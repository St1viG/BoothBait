import type { CSSProperties } from 'react'
import type { DisplaySnapshot, Profile } from '../../types/index.ts'
import { HUB_MAP, type Room } from './hubMap.ts'
import { countOf, dungeonName, feedLine, freshCaptures, markerHolder, placeSpots, playerColour } from './hubView.ts'
import { PixelIcon } from './PixelIcon.tsx'

export interface HubMapProps {
  venue: DisplaySnapshot | null
  /** Why the last request for the venue failed, if it did. */
  error: string | null
  me: Profile | null
  /** The spot the player last scanned. */
  hereId: string | undefined
  chosenId: string | undefined
  onChoose: (poiId: string) => void
}

const place = (room: Room): CSSProperties => ({
  left: `${(room.x / HUB_MAP.width) * 100}%`,
  top: `${(room.y / HUB_MAP.height) * 100}%`,
})

/** The drawn map with a flag in each dungeon's room, how many are playing, and the newest news. */
export function HubMap({ venue, error, me, hereId, chosenId, onChoose }: HubMapProps) {
  const fresh = venue ? freshCaptures(venue.feed, venue.serverTime) : null
  const news = venue ? feedLine(venue.feed, venue.serverTime, venue.stats.players, me?.username) : null
  return (
    <div className="hub__map" style={{ aspectRatio: `${HUB_MAP.width} / ${HUB_MAP.height}` }}>
      <img className="hub__map-art" src={HUB_MAP.image} alt="" />

      {venue && (
        <p className="hub__live hub__small" data-stale={error !== null}>
          <span className="hub__dot" aria-hidden="true" />
          <strong>{error === null ? 'LIVE' : 'OFFLINE'}</strong>
          <span>{countOf(venue.stats.players, 'player')}</span>
        </p>
      )}

      {venue &&
        placeSpots(venue.pois).map(({ poi, room }) => {
          const colour = poi.holder ? playerColour(poi.holder.playerId, me?.id) : null
          const holder = markerHolder(poi, me?.id)
          const here = poi.id === hereId
          return (
            <button
              key={poi.id}
              type="button"
              className="hub__marker"
              style={{ ...place(room), ...(colour ? { '--hub-holder': colour } : {}) } as CSSProperties}
              data-held={colour !== null}
              data-label={room.label}
              aria-pressed={poi.id === chosenId}
              aria-label={`${dungeonName(poi)}, ${poi.holder ? `flag held by ${holder === 'You' ? 'you' : holder}` : holder.toLowerCase()}${here ? ', you are here' : ''}. Show details`}
              onClick={() => onChoose(poi.id)}
            >
              {fresh?.has(poi.id) && <span className="hub__ring" aria-hidden="true" />}
              <span className="hub__pole" aria-hidden="true" />
              {poi.capturable && (
                <span className="hub__cloth" aria-hidden="true">
                  {poi.holder ? poi.holder.username.charAt(0).toUpperCase() : '?'}
                </span>
              )}
              <span className="hub__label" aria-hidden="true">
                <strong>{dungeonName(poi)}</strong>
                <span className="hub__label-holder">{holder}</span>
                {here && (
                  <span className="hub__here">
                    <PixelIcon name="here" size={8} />
                    YOU ARE HERE
                  </span>
                )}
              </span>
            </button>
          )
        })}

      <div className="hub__feed" data-mine={news?.mine ?? false}>
        <PixelIcon name="flag" size={12} />
        <p aria-live="polite">{news ? news.text : error ? 'No connection to the venue' : 'Loading…'}</p>
        {news && <span className="hub__small">{news.tag}</span>}
      </div>
    </div>
  )
}
