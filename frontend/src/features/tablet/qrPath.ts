/** Builds one SVG path with a 1x1 square per dark module, offset by the quiet zone. */
export function qrPath(data: boolean[][], border: number): string {
  let path = ''
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) path += `M${x + border} ${y + border}h1v1h-1z`
    })
  })
  return path
}
