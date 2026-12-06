/** The pixel icons of the wood design mockups, each with the grid it is drawn on. */
const ICONS = {
  flag: ['0 0 5 6', 'M0 0h1v6H0zM1 0h4v1H1zM1 1h3v1H1zM1 2h4v1H1z'],
  lock: ['0 0 5 6', 'M1 0h3v1H1zM0 1h1v2H0zM4 1h1v2H4zM0 3h5v3H0z'],
  next: ['0 0 5 6', 'M0 0h2v1h1v1h1v1h1v1H4v1H3v1H2v-1H0z'],
  back: ['0 0 5 6', 'M3 0h2v1H4v1H3v2h1v1h1v1H3V5H2V4H1V2h1V1h1z'],
  play: ['0 0 6 7', 'M0 0h2v1h1v1h1v1h1v1h-1v1h-1v1H2v1H0z'],
  here: ['0 0 5 4', 'M0 0h5v1H4v1H3v1H2V2H1V1H0z'],
  check: ['0 0 9 7', 'M8 0h1v2H8v1H7v1H6v1H5v1H4v1H3V6H2V5H1V4H0V3h2v1h1v1h1V4h1V3h1V2h1V1h1z'],
  qr: ['0 0 7 7', 'M0 0h3v3H0zM4 0h3v3H4zM0 4h3v3H0zM4 4h1v1H4zM6 4h1v1H6zM5 5h1v1H5zM4 6h1v1H4zM6 6h1v1H6z'],
  dungeons: ['0 0 9 8', 'M1 0h1v1h1V0h1v1h1V0h1v1h1V0h1v2H1zM2 2h5v6H2zM4 5h1v3H4z'],
  camp: ['0 0 9 8', 'M4 0h1v1H4zM3 1h3v1H3zM3 2h1v1H3zM5 2h1v1H5zM2 3h1v2H2zM6 3h1v2H6zM1 5h1v2H1zM7 5h1v2H7zM4 4h1v3H4zM0 7h9v1H0z'],
  hub: ['0 0 9 8', 'M0 2h2v6H0zM3 1h3v6H3zM7 2h2v6H7z'],
  sound: ['0 0 11 11', 'M1 4h2v3H1zM3 3h1v5H3zM4 2h1v7H4zM5 1h1v9H5zM7 4h1v3H7zM8 3h1v1H8zM8 7h1v1H8zM9 2h1v1H9zM9 8h1v1H9zM10 3h1v5h-1z'],
  mute: ['0 0 11 11', 'M1 4h2v3H1zM3 3h1v5H3zM4 2h1v7H4zM5 1h1v9H5zM7 3h1v1H7zM10 3h1v1h-1zM8 4h1v1H8zM9 4h1v1H9zM8 5h2v1H8zM8 6h1v1H8zM9 6h1v1H9zM7 7h1v1H7zM10 7h1v1h-1z'],
  rune: ['0 0 6 8', 'M2 0h2v1h1v6H4v1H2V7H1V1h1zM2 2v1h1v1h1V3H3V2zM2 5v1h2V5z'],
  ranks: ['0 0 6 6', 'M0 3h2v3H0zM2 1h2v5H2zM4 2h2v4H4z'],
  stats: ['0 0 6 6', 'M0 0h6v1H0zM0 2h4v1H0zM0 4h5v1H0z'],
  trophy: ['0 0 6 6', 'M0 0h6v2H5v1H4v1H3v2H2V4H1V3H0z'],
  camera: ['0 0 8 7', 'M2 0h4v1h2v6H0V1h2zM3 2v1H2v2h1v1h2V5h1V3H5V2z'],
  save: ['0 0 5 6', 'M2 0h1v3h1v1H3v1H2V4H1V3h1zM0 5h5v1H0z'],
  share: ['0 0 6 6', 'M4 0h2v2H4zM0 2h2v2H0zM4 4h2v2H4zM2 2h2v1H2zM2 3h2v1H2z'],
  close: ['0 0 5 5', 'M0 0h1v1H0zM4 0h1v1H4zM1 1h1v1H1zM3 1h1v1H3zM2 2h1v1H2zM1 3h1v1H1zM3 3h1v1H3zM0 4h1v1H0zM4 4h1v1H4z'],
  replay: ['0 0 7 7', 'M2 0h3v1h1v1h1v2H6V3H5V2H3v1h1v1H0V0h1v1h1zM1 4h1v1h2v1h1V5h1v2H4V6H2V5H1z'],
  heart: ['0 0 8 7', 'M1 0h2v1h2V0h2v1h1v3H7v1H6v1H5v1H3V6H2V5H1V4H0V1h1z'],
  leave: ['0 0 7 7', 'M0 0h4v1H1v5h3v1H0zM4 2h1v1h2v1H5v1H4z'],
} as const

export type PixelIconName = keyof typeof ICONS

/** `size` is the width in CSS pixels; the height follows the grid. The icon is decoration: label its button instead. */
export function PixelIcon({ name, size, color, className }: { name: PixelIconName; size: number; color?: string; className?: string }) {
  const [viewBox, path] = ICONS[name]
  const [, , width, height] = viewBox.split(' ').map(Number)
  return (
    <svg
      className={className}
      width={size}
      height={(size * height!) / width!}
      viewBox={viewBox}
      fill={color ?? 'currentColor'}
      fillRule={name === 'dungeons' ? 'evenodd' : undefined}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}
