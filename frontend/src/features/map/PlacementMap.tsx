import type { MouseEvent } from 'react'
import { MapArt } from './MapArt.tsx'
import { clamp, pointOnMap } from './position.ts'
import './venueMap.css'

export interface PlacementMapProps {
  /** Spots already on the map, to place the new one among them. */
  others: { id: string; name: string; mapX: number; mapY: number }[]
  x: number
  y: number
  onPlace: (x: number, y: number) => void
}

/** A map that places one spot where it is tapped. The number fields beside it do the same by keyboard. */
export function PlacementMap({ others, x, y, onPlace }: PlacementMapProps) {
  function place(event: MouseEvent<HTMLDivElement>) {
    const map = event.currentTarget
    const box = map.getBoundingClientRect()
    // Positions are shares of the area inside the border, which is where the pins are laid out.
    const area = { left: box.left + map.clientLeft, top: box.top + map.clientTop, width: map.clientWidth, height: map.clientHeight }
    const point = pointOnMap(area, event.clientX, event.clientY)
    onPlace(point.x, point.y)
  }
  const at = (mapX: number, mapY: number) => ({ left: `${clamp(mapX) * 100}%`, top: `${clamp(mapY) * 100}%` })
  return (
    <div className="bb-map bb-map--place" role="group" aria-label="Place the spot on the map" onClick={place}>
      <MapArt />
      {others.map((other) => (
        <span key={other.id} className="bb-map__other" style={at(other.mapX, other.mapY)}>
          {other.name}
        </span>
      ))}
      <span className="bb-map__target" style={at(x, y)} />
    </div>
  )
}
