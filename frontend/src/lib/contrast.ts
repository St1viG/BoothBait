/** WCAG 2.x contrast of two colours, for checking the theme. Colours are `#rrggbb`. */

function channels(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  if (!match) throw new Error(`Not a #rrggbb colour: ${hex}`)
  return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)]
}

function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((value) => {
    const unit = value / 255
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** The contrast ratio, from 1 (no contrast) to 21 (black on white). Order does not matter. */
export function contrastRatio(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

/** Colour `top` laid over `bottom` at `opacity` (0 to 1), as `#rrggbb`. */
export function blend(top: string, bottom: string, opacity: number): string {
  const [a, b] = [channels(top), channels(bottom)]
  const mixed = a.map((value, index) => Math.round(value * opacity + b[index] * (1 - opacity)))
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

/** Reads `--name: #rrggbb;` declarations of a stylesheet. */
export function readColorTokens(css: string): Record<string, string> {
  const tokens: Record<string, string> = {}
  for (const match of css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) tokens[match[1]] = match[2]
  return tokens
}
