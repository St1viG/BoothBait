import type { CSSProperties } from 'react'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { useCountdown } from '../../hooks/useCountdown.ts'
import { formatClock } from '../../lib/format.ts'
import type { DisplaySnapshot, POI, Profile } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { bossSheetUrl } from '../battle/sprites.ts'
import { FlagTicks } from './FlagTicks.tsx'
import { useFlagTicks } from './flagTicks.ts'
import { HUB_MAP, type Room } from './hubMap.ts'
import { countOf, feedLine, freshCaptures, isSealed, markerHolder, placeSpots, playerColour, playerInk, sandRows, shownName } from './hubView.ts'

export interface HubMapProps {
  venue: DisplaySnapshot | null
  /** Why the last request for the venue failed, if it did. */
  error: string | null
  me: Profile | null
  /** The spot the player last scanned. */
  hereId: string | undefined
  chosenId: string | undefined
  onChoose: (poiId: string) => void
  /** Spots whose flag was taken from the player while they looked at the Hub. */
  stolen?: ReadonlySet<string>
}

const place = (room: Room): CSSProperties => ({
  left: `${(room.x / HUB_MAP.width) * 100}%`,
  top: `${(room.y / HUB_MAP.height) * 100}%`,
})

/** The hourglass of the next flag reset: the sand runs down a row a second, and the time is beside it. */
function ResetClock({ at }: { at: number | null }) {
  const left = useCountdown(at, 1000)
  if (left === null) return null
  const top = sandRows(left)
  const bottom = 15 - top
  const shown = formatClock(left)
  return (
    <div className="wood-plank hub__reset" role="timer" aria-label={`Flags reset in ${shown}`}>
      <svg className="hub__glass" viewBox="0 0 27 39" aria-hidden="true" shapeRendering="crispEdges">
        <clipPath id="hub-glass">
          <polygon points="6,3 21,3 21,9 15,18 15,21 21,30 21,36 6,36 6,30 12,21 12,18 6,9" />
        </clipPath>
        <g clipPath="url(#hub-glass)">
          <rect x="3" y="3" width="21" height="33" fill="#cfe9ff26" />
          <rect x="3" y={3 + (15 - top)} width="21" height={top} fill="#f2c77a" />
          {top > 0 && <rect className="hub__stream" x="12" y="18" width="3" height={18 - bottom} fill="#f2c77a" />}
          <rect x="3" y={36 - bottom} width="21" height={bottom} fill="#e0a955" />
        </g>
        <rect x="0" y="0" width="27" height="4" fill="#b07a44" stroke="#1a0f07" />
        <rect x="0" y="35" width="27" height="4" fill="#b07a44" stroke="#1a0f07" />
        <rect x="1" y="4" width="3" height="31" fill="#8f5f37" />
        <rect x="23" y="4" width="3" height="31" fill="#8f5f37" />
      </svg>
      <span className="hub__reset-text">
        <span className="wood-lbl">Flags reset in</span>
        <strong>{shown}</strong>
      </span>
    </div>
  )
}

/** What stands in a dungeon's room: its boss, in shadow until the player has faced it. */
function MarkerArt({ poi, sealed }: { poi: POI; sealed: boolean }) {
  if (!poi.boss) {
    return (
      <span className="wood-seal hub__marker-seal" aria-hidden="true">
        ?
      </span>
    )
  }
  return (
    <span className="hub__marker-art" data-sealed={sealed} aria-hidden="true">
      <Sprite sheetUrl={bossSheetUrl(poi.boss.id)} animation="idle" label="" />
    </span>
  )
}

/** The drawn map in its parchment frame: a flag in each dungeon's room, how many play, when flags reset, and the newest news. */
export function HubMap({ venue, error, me, hereId, chosenId, onChoose, stolen }: HubMapProps) {
  const fresh = venue ? freshCaptures(venue.feed, venue.serverTime) : null
  const ticks = useFlagTicks(venue)
  const news = venue ? feedLine(venue.feed, venue.serverTime, venue.stats.players, me?.username, stolen) : null
  return (
    <div className="wood-paper hub__frame" style={{ backgroundPosition: 'calc(-10 * var(--wood-u)) calc(-60 * var(--wood-u))' }}>
      <span className="wood-nail" style={{ left: 5, top: 5 }} />
      <span className="wood-nail" style={{ right: 5, top: 5 }} />
      <span className="wood-nail" style={{ left: 5, bottom: 5 }} />
      <span className="wood-nail" style={{ right: 5, bottom: 5 }} />
      <div className="hub__map">
        <img className="hub__map-art" src={HUB_MAP.image} alt="" />

        {venue && (
          <p className="wood-paper wood-chip hub__live" data-stale={error !== null}>
            <span className="hub__dot" aria-hidden="true" />
            <span className="wood-lbl wood-red">{error === null ? 'Live' : 'Offline'}</span>
            <span className="wood-ink2">{countOf(venue.stats.players, 'player')}</span>
          </p>
        )}

        {venue && <ResetClock at={venue.game.nextFlagResetAt} />}

        {venue &&
          placeSpots(venue.pois).map(({ poi, room }, index) => {
            const colour = poi.holder ? playerColour(poi.holder.playerId, me?.id) : null
            const holder = markerHolder(poi, me?.id)
            const here = poi.id === hereId
            const sealed = isSealed(poi, me)
            const name = shownName(poi, me)
            const chosen = poi.id === chosenId
            return (
              <button
                key={poi.id}
                type="button"
                className="hub__marker"
                style={{ ...place(room), ...(colour ? { '--hub-holder': colour } : {}) } as CSSProperties}
                data-held={colour !== null}
                data-label={room.label}
                aria-pressed={chosen}
                aria-label={`${name}, ${sealed ? 'boss not yet faced, ' : ''}${poi.holder ? `flag held by ${holder === 'You' ? 'you' : holder}` : holder.toLowerCase()}${here ? ', you are here' : ''}. Show details`}
                onClick={() => onChoose(poi.id)}
              >
                {fresh?.has(poi.id) && <span className="hub__ring" aria-hidden="true" />}
                {chosen && <span className="hub__picked" aria-hidden="true" />}
                <MarkerArt poi={poi} sealed={sealed} />
                <span className="hub__pole" aria-hidden="true" />
                {poi.capturable && (
                  <span className="hub__cloth" aria-hidden="true">
                    {poi.holder ? poi.holder.username.charAt(0).toUpperCase() : '?'}
                  </span>
                )}
                <FlagTicks ticks={ticks} poiId={poi.id} />
                <span
                  className="hub__label"
                  aria-hidden="true"
                  style={{ backgroundPosition: `calc(${-20 - index * 90} * var(--wood-u)) calc(${-30 - index * 110} * var(--wood-u))` }}
                >
                  <strong>{name}</strong>
                  <span className="hub__label-holder" style={poi.holder ? { color: playerInk(poi.holder.playerId, me?.id) } : undefined}>
                    {holder}
                  </span>
                  {here && (
                    <span className="hub__here">
                      <PixelIcon name="here" size={8} />
                      You are here
                    </span>
                  )}
                </span>
              </button>
            )
          })}

        <div className="hub__feed" data-tone={news?.tone ?? 'plain'}>
          <PixelIcon name="flag" size={12} />
          <p aria-live="polite">{news ? news.text : error ? 'No connection to the venue' : 'Loading…'}</p>
          {news && <span className="wood-lbl">{news.tag}</span>}
        </div>
      </div>
    </div>
  )
}
