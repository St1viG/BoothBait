/**
 * How full each cell of a bar cut into `cells` equal parts is, from 0 to 1, filled from the left.
 * With `steps`, a cell fills in that many whole steps, rounded up: any health left shows.
 */
export function cellFills(value: number, max: number, cells: number, steps?: number): number[] {
  const filled = max > 0 ? (Math.min(Math.max(value, 0), max) * cells) / max : 0
  return Array.from({ length: cells }, (_, index) => {
    const fill = Math.min(1, Math.max(0, filled - index))
    // The small subtraction keeps a rounding error such as 0.5000000001 from adding a step.
    return steps ? Math.max(0, Math.ceil(fill * steps - 1e-6)) / steps : fill
  })
}
