import type { POI } from '../../types'
import { MapArt } from './MapArt.tsx'
import { clamp } from './position.ts'
import './venueMap.css'

export interface PlayerMapProps {
  pois: POI[]
  /** The spot the player last scanned. */
  hereId: string | null
  chosenId: string | null
  onChoose: (poiId: string) => void
}

/**
 * The venue map on a phone. A screen this small has no room for names, so each pin carries the
 * number its spot has in the list below the map.
 */
export function PlayerMap({ pois, hereId, chosenId, onChoose }: PlayerMapProps) {
  return (
    <div className="bb-map bb-map--player" role="group" aria-label="Venue map">
      <MapArt />
      {pois.map((poi, index) => {
        const here = poi.id === hereId
        return (
          <button
            key={poi.id}
            type="button"
            className="bb-map__dot"
            style={{ left: `${clamp(poi.mapX) * 100}%`, top: `${clamp(poi.mapY) * 100}%` }}
            data-here={here}
            data-chosen={poi.id === chosenId}
            aria-pressed={poi.id === chosenId}
            aria-label={`Pin ${index + 1}: ${poi.name}${here ? ', you were here' : ''}`}
            onClick={() => onChoose(poi.id)}
          >
            {index + 1}
            {here && <span className="bb-map__you">You</span>}
          </button>
        )
      })}
    </div>
  )
}
