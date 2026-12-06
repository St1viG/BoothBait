import { Icon } from '../../components/ui/index.ts'
import type { POI } from '../../types'
import { MapArt } from './MapArt.tsx'
import { pinIcon, pinLabel } from './pins.ts'
import { clamp } from './position.ts'
import './venueMap.css'

export interface VenueMapProps {
  pois: POI[]
}

/** Every POI on the venue map, with its boss, its flag holder and whether a fight is on. */
export function VenueMap({ pois }: VenueMapProps) {
  return (
    <div className="bb-map" role="list" aria-label="Venue map">
      <MapArt />
      {pois.map((poi) => (
        <div
          key={poi.id}
          role="listitem"
          className="bb-map__poi"
          style={{ left: `${clamp(poi.mapX) * 100}%`, top: `${clamp(poi.mapY) * 100}%` }}
          data-round={poi.roundStatus}
          data-held={poi.holder !== null}
        >
          <span className="bb-map__pin">
            <Icon name={pinIcon(poi)} size={24} label={pinLabel(poi)} />
          </span>
          <span className="bb-map__boss">{poi.kind === 'booth' ? 'Booth' : (poi.boss?.name ?? 'No boss')}</span>
          {poi.holder && <span className="bb-map__holder">{poi.holder.username}</span>}
          <span className="bb-map__place">{poi.name}</span>
        </div>
      ))}
    </div>
  )
}
