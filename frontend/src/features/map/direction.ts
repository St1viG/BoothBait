import type { POI } from '../../types'

/** The shape of the venue picture, across by down; see `public/assets/maps/README.md`. */
const ASPECT = { across: 16, down: 10 }

/** An angle in degrees, from 0 up to 360. */
export function turn(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

type Place = Pick<POI, 'mapX' | 'mapY'>

/** The direction from one spot to another as the map is drawn: degrees clockwise from the top. */
export function mapAngle(from: Place, to: Place): number {
  const across = (to.mapX - from.mapX) * ASPECT.across
  const down = (to.mapY - from.mapY) * ASPECT.down
  return turn((Math.atan2(across, -down) * 180) / Math.PI)
}

/**
 * Where an arrow on the screen points so that it points at the spot in the room. `topHeading` is
 * the compass direction the top of the map faces, `heading` the one the phone faces.
 */
export function arrowAngle(onMap: number, topHeading: number, heading: number): number {
  return turn(onMap + topHeading - heading)
}

const AROUND = ['ahead', 'ahead on the right', 'to the right', 'behind on the right', 'behind', 'behind on the left', 'to the left', 'ahead on the left']
const ON_MAP = ['up', 'up and right', 'right', 'down and right', 'down', 'down and left', 'left', 'up and left']

const eighth = (angle: number) => Math.round(turn(angle) / 45) % 8

/** The arrow in words, relative to the person holding the phone. */
export const aroundWords = (angle: number): string => AROUND[eighth(angle)]

/** The same in words of the map, for when there is no compass. */
export const mapWords = (angle: number): string => ON_MAP[eighth(angle)]
