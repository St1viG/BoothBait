/** The booth screen's own pixel icons, drawn row by row: `#` is a lit pixel. */
const GLYPHS = {
  sword: ['......##', '.....###', '....###.', '.#.###..', '..###...', '..###...', '.##..#..', '##......'],
  crown: ['#...#...#', '##.###.##', '#########', '#########', '.#######.'],
  person: ['..##..', '.####.', '.####.', '..##..', '.####.', '######', '######'],
} as const

export type BoothIconName = keyof typeof GLYPHS

/** One rectangle for each run of lit pixels in a row. */
function pathOf(rows: readonly string[]): string {
  let path = ''
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y]!
    let x = 0
    while (x < row.length) {
      if (row[x] !== '#') {
        x++
        continue
      }
      let end = x
      while (end < row.length && row[end] === '#') end++
      path += `M${x} ${y}h${end - x}v1h${x - end}z`
      x = end
    }
  }
  return path
}

/** `size` is the width in CSS pixels; the icon is decoration and is hidden from screen readers. */
export function BoothIcon({ name, size, className }: { name: BoothIconName; size: number; className?: string }) {
  const rows = GLYPHS[name]
  const width = rows[0].length
  const height = rows.length
  return (
    <svg
      className={className}
      width={size}
      height={(size * height) / width}
      viewBox={`0 0 ${width} ${height}`}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d={pathOf(rows)} />
    </svg>
  )
}
