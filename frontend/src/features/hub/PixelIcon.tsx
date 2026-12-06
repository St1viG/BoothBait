/** The pixel icons of the design, each with the grid it is drawn on. */
const ICONS = {
  flag: ['0 0 5 6', 'M0 0h1v6H0zM1 0h4v1H1zM1 1h3v1H1zM1 2h4v1H1z'],
  lock: ['0 0 5 6', 'M1 0h3v1H1zM0 1h1v2H0zM4 1h1v2H4zM0 3h5v3H0z'],
  next: ['0 0 5 6', 'M0 0h2v1h1v1h1v1h1v1H4v1H3v1H2v-1H0z'],
  here: ['0 0 5 4', 'M0 0h5v1H4v1H3v1H2V2H1V1H0z'],
  check: ['0 0 9 7', 'M8 0h1v2H8v1H7v1H6v1H5v1H4v1H3V6H2V5H1V4H0V3h2v1h1v1h1V4h1V3h1V2h1V1h1z'],
  qr: ['0 0 7 7', 'M0 0h3v3H0zM4 0h3v3H4zM0 4h3v3H0zM4 4h1v1H4zM6 4h1v1H6zM5 5h1v1H5zM4 6h1v1H4zM6 6h1v1H6z'],
  dungeons: ['0 0 9 8', 'M1 0h1v1h1V0h1v1h1V0h1v1h1V0h1v2H1zM2 2h5v6H2zM4 5h1v3H4z'],
  camp: ['0 0 9 8', 'M4 0h1v1H4zM3 1h3v1H3zM3 2h1v1H3zM5 2h1v1H5zM2 3h1v2H2zM6 3h1v2H6zM1 5h1v2H1zM7 5h1v2H7zM4 4h1v3H4zM0 7h9v1H0z'],
} as const

/** `size` is the width in CSS pixels; the height follows the grid. */
export function PixelIcon({ name, size }: { name: keyof typeof ICONS; size: number }) {
  const [viewBox, path] = ICONS[name]
  const [, , width, height] = viewBox.split(' ').map(Number)
  return (
    <svg width={size} height={(size * height!) / width!} viewBox={viewBox} fill="currentColor" fillRule={name === 'dungeons' ? 'evenodd' : undefined} shapeRendering="crispEdges" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}
