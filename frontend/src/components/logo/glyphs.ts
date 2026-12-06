/** Letters as pixels, `#` being a lit one. 5 x 7 for the initials of a product, 3 x 5 for the name of the company. */
const BIG: Record<string, string[]> = {
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
}

const SMALL: Record<string, string[]> = {
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  E: ['###', '#..', '##.', '#..', '###'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  N: ['#.#', '###', '###', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
}

/** The tiles: what they show and who they are for. */
export type LogoKind = 'jetbrains' | 'clion' | 'rustrover' | 'pycharm' | 'intellij' | 'webstorm'

/** The two letters of a product's tile, as JetBrains prints them. */
const INITIALS: Record<Exclude<LogoKind, 'jetbrains'>, string> = {
  clion: 'CL',
  rustrover: 'RR',
  pycharm: 'PC',
  intellij: 'IJ',
  webstorm: 'WS',
}

export const LOGO_NAMES: Record<LogoKind, string> = {
  jetbrains: 'JetBrains',
  clion: 'CLion',
  rustrover: 'RustRover',
  pycharm: 'PyCharm',
  intellij: 'IntelliJ IDEA',
  webstorm: 'WebStorm',
}

/** The size of the drawing: every tile is on a square of this many units. */
export const LOGO_GRID = 64

/** The tile of a boss, by the id the server gives it. A boss with no product tile gets none. */
export function logoForBoss(bossId: string | null | undefined): LogoKind | null {
  if (!bossId) return null
  if (bossId === 'intellij-idea') return 'intellij'
  return bossId in INITIALS ? (bossId as LogoKind) : null
}

/** One lit run of pixels as a closed rectangle. */
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`

/** The rectangles of `rows` drawn at `scale` units a pixel, from (x, y); a row's lit runs are joined. */
function pixels(rows: string[], x: number, y: number, scale: number): string[] {
  const out: string[] = []
  rows.forEach((row, r) => {
    for (const run of row.matchAll(/#+/g)) {
      out.push(rect(x + run.index * scale, y + r * scale, run[0].length * scale, scale))
    }
  })
  return out
}

/** A word in the small letters, from (x, y), one unit between them. */
function word(text: string, x: number, y: number, scale: number): string[] {
  const out: string[] = []
  let at = x
  for (const letter of text) {
    out.push(...pixels(SMALL[letter]!, at, y, scale))
    at += 3 * scale + 1
  }
  return out
}

/**
 * The outline of a tile as one path, to be filled with the even-odd rule: a frame, a solid square
 * inside it, and the letters and the bar cut out of the square, as on JetBrains' own tiles.
 */
export function logoPath(kind: LogoKind): string {
  const frame = [rect(0, 0, 64, 64), rect(3, 3, 58, 58)]
  const square = [rect(8, 8, 48, 48)]
  const bar = rect(14, 44, 18, 4)
  if (kind === 'jetbrains') {
    return [...frame, ...square, ...word('JET', 12, 13, 2), ...word('BRAINS', 12, 26, 2), rect(12, 44, 18, 4)].join('')
  }
  const [first, second] = INITIALS[kind]
  return [...frame, ...square, ...pixels(BIG[first!]!, 14, 14, 3), ...pixels(BIG[second!]!, 32, 14, 3), bar].join('')
}
