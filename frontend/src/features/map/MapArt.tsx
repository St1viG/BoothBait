import { useState } from 'react'

/** The picture of the venue; see `public/assets/maps/README.md`. */
export const MAP_ART = '/assets/maps/venue.png'

/** The venue picture behind the pins. A venue without one shows the grid underneath. */
export function MapArt() {
  const [missing, setMissing] = useState(false)
  if (missing) return null
  return <img className="bb-map__art" src={MAP_ART} alt="" onError={() => setMissing(true)} />
}
