/** A map position as a share of the map, kept inside it. */
export function clamp(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

/** The corner and size of the map's drawing area, in the same units as the tap. */
export interface Area {
  left: number
  top: number
  width: number
  height: number
}

/** Where on the map a tap landed, in the two decimals the admin form shows. */
export function pointOnMap(area: Area, x: number, y: number): { x: number; y: number } {
  const share = (value: number) => Math.round(clamp(value) * 100) / 100
  return { x: share((x - area.left) / area.width), y: share((y - area.top) / area.height) }
}
