import type { CSSProperties } from 'react'
import { PixelIcon } from '../../components/ui/index.ts'
import { formatClock } from '../../lib/format.ts'
import type { DisplaySnapshot, POI, POIRoundStatus, UnixMs } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { bossSheetUrl } from '../battle/sprites.ts'
import { FlagTicks } from '../hub/FlagTicks.tsx'
import { type FlagTick, useFlagTicks } from '../hub/flagTicks.ts'
import { HUB_MAP, type Room } from '../hub/hubMap.ts'
import { dungeonName, dungeonPlace, freshCaptures, placeSpots, playerColour } from '../hub/hubView.ts'
import { BoothIcon } from './BoothIcon.tsx'
import { fightAt } from './boothView.ts'

export interface BoothMapProps {
  venue: DisplaySnapshot
  serverNow: UnixMs
  /** The connection is down: what shows may be old. */
  offline?: boolean
}

/** Where a room sits on the map, as a share of the picture. */
function placeOf(room: Room): CSSProperties {
  return {
    left: `${(room.x / HUB_MAP.width) * 100}%`,
    top: `${(room.y / HUB_MAP.height) * 100}%`,
  }
}

/** Who has the flag, in a few words. */
function holderText(poi: POI): string {
  if (!poi.capturable) return 'No flag'
  if (!poi.holder) return 'Unclaimed'
  return poi.holder.username
}

/** The fight at a spot, in a few words, or null when there is none. */
function fightText(status: POIRoundStatus): string | null {
  if (status === 'forming') return 'Fight starting'
  if (status === 'running') return 'Fight on!'
  return null
}

interface SpotProps {
  poi: POI
  room: Room
  fight: POIRoundStatus
  /** Its flag changed hands a moment ago. */
  fresh: boolean
  /** The points its flag is bringing its holder. */
  ticks: FlagTick[]
}

/** A dungeon on the map: its boss in the room, its flag, and a tag with who holds it. */
function Spot({ poi, room, fight: status, fresh, ticks }: SpotProps) {
  const colour = poi.holder ? playerColour(poi.holder.playerId, undefined) : null
  const style = { ...placeOf(room) } as CSSProperties & Record<string, string>
  if (colour) style['--holder'] = colour
  const fight = fightText(status)

  return (
    <li className="booth-spot" style={style} data-held={colour !== null} data-label={room.label} data-fight={status}>
      {fresh && <span className="booth-spot__ring" aria-hidden="true" />}
      {poi.boss ? (
        <span className="booth-spot__art" aria-hidden="true">
          <Sprite sheetUrl={bossSheetUrl(poi.boss.id)} animation="idle" label="" />
        </span>
      ) : (
        <span className="wood-seal booth-spot__seal" aria-hidden="true">
          ?
        </span>
      )}
      <span className="booth-spot__pole" aria-hidden="true" />
      {poi.capturable && (
        <span className="booth-spot__cloth" aria-hidden="true">
          {poi.holder ? poi.holder.username.charAt(0).toUpperCase() : '?'}
        </span>
      )}
      <FlagTicks ticks={ticks} poiId={poi.id} />
      <span className="booth-spot__label">
        <strong>{dungeonName(poi)}</strong>
        <span className="booth-spot__place">{dungeonPlace(poi)}</span>
        <span className="booth-spot__holder">
          <PixelIcon name="flag" size={10} />
          {holderText(poi)}
        </span>
        {fight && (
          <span className="booth-spot__fight">
            <BoothIcon name="sword" size={10} />
            {fight}
          </span>
        )}
      </span>
    </li>
  )
}

/** The countdown to the next flag reset, while one is coming. */
function ResetTime({ venue, serverNow }: { venue: DisplaySnapshot; serverNow: UnixMs }) {
  const at = venue.game.nextFlagResetAt
  if (venue.game.status !== 'running' || at === null) return null
  return (
    <p className="booth-map__reset">
      <span>Flags reset in</span>
      <strong>{formatClock(at - serverNow)}</strong>
    </p>
  )
}

/** The drawn map of the dungeons, with the newest news running along its bottom. */
export function BoothMap({ venue, serverNow, offline = false }: BoothMapProps) {
  const fresh = freshCaptures(venue.feed, serverNow)
  const spots = placeSpots(venue.pois)
  const latest = venue.feed[0]
  const ticks = useFlagTicks(venue)

  return (
    <div className="booth-map">
      <div className="booth-map__art">
        <img className="booth-map__img" src={HUB_MAP.image} alt="" />

        <p className="booth-map__live" data-stale={offline}>
          <span className="booth-map__dot" aria-hidden="true" />
          {offline ? 'Offline' : 'Live'}
        </p>

        <ResetTime venue={venue} serverNow={serverNow} />

        <ul className="booth-map__spots" aria-label="Dungeons">
          {spots.map(({ poi, room }) => (
            <Spot key={poi.id} poi={poi} room={room} fight={fightAt(poi.id, venue.rounds)} fresh={fresh.has(poi.id)} ticks={ticks} />
          ))}
        </ul>

        <div className="booth-map__feed">
          <span className="booth-map__news">News</span>
          <p aria-live="polite">{latest ? latest.message : 'Flags change hands live. Take one!'}</p>
        </div>
      </div>
    </div>
  )
}
