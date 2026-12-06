import type { Side } from '../../lib/taunts.ts'

/** One animation of a sprite sheet, as `sheet.json` describes it. */
export interface SheetAnimation {
  row: number
  frames: number
  fps: number
  loop: boolean
}

/** The frame data next to a sprite sheet (see `art/README.md`). */
export interface SpriteSheet {
  image: string
  frameWidth: number
  frameHeight: number
  columns: number
  rows: number
  animations: Record<string, SheetAnimation>
}

export const bossSheetUrl = (bossId: string) => `/assets/sprites/bosses/${bossId}/sheet.json`

/** What a boss plays for its nth miss, counted from 1: a boss with a `special` attack takes turns. */
export function bossAttack(sheet: SpriteSheet | null, nth: number): 'attack' | 'special' {
  return sheet?.animations.special && nth % 2 === 0 ? 'special' : 'attack'
}

/** Which side of the boss area an attack comes from: the twins' fire is the left dragon, the special the right. */
export function attackSide(attack: 'attack' | 'special'): Side {
  return attack === 'special' ? 'right' : 'left'
}

/** The dungeon behind every fight, and its first frame for players who asked for less motion. */
export const BACKDROP_URL = '/assets/backgrounds/cave.gif'
export const BACKDROP_STILL_URL = '/assets/backgrounds/cave.png'

/** The road at dusk behind a captured flag, and its first frame. */
export const VICTORY_BACKDROP_URL = '/assets/backgrounds/victory.gif'
export const VICTORY_BACKDROP_STILL_URL = '/assets/backgrounds/victory.png'

const cache = new Map<string, Promise<SpriteSheet>>()
const loaded = new Map<string, SpriteSheet>()

/** Loads a sheet's frame data once. Rows and frame counts change when real art arrives, so they are read, not hard-coded. */
export function loadSheet(url: string): Promise<SpriteSheet> {
  let sheet = cache.get(url)
  if (!sheet) {
    sheet = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`)
      const data = (await response.json()) as SpriteSheet
      loaded.set(url, data)
      return data
    })
    // A failed load is tried again the next time.
    sheet.catch(() => cache.delete(url))
    cache.set(url, sheet)
  }
  return sheet
}

/** A sheet's frame data if it has been loaded already, so a sprite can draw on its first render instead of after one. */
export function peekSheet(url: string): SpriteSheet | null {
  return loaded.get(url) ?? null
}

/** Where a sheet's picture is: next to its `sheet.json`. */
export function sheetImageUrl(sheet: SpriteSheet, sheetUrl: string): string {
  return sheetUrl.slice(0, sheetUrl.lastIndexOf('/') + 1) + sheet.image
}

/**
 * The CSS that shows one frame of an animation, scaled so a frame is `size` pixels wide, or, with
 * no size, as wide as its container.
 */
export function frameStyle(
  sheet: SpriteSheet,
  sheetUrl: string,
  animation: string,
  frame: number,
  size?: number,
): Record<string, string | number> {
  const clip = sheet.animations[animation] ?? sheet.animations.idle
  const row = clip?.row ?? 0
  const index = Math.min(Math.max(0, frame), Math.max(0, (clip?.frames ?? 1) - 1))
  const shared = { backgroundImage: `url("${sheetImageUrl(sheet, sheetUrl)}")`, imageRendering: 'pixelated' }
  if (size === undefined) {
    // In percentages, a position is a share of the room the sheet has to move in, not of the sheet.
    const share = (at: number, count: number) => (count > 1 ? (at / (count - 1)) * 100 : 0)
    return {
      ...shared,
      width: '100%',
      aspectRatio: `${sheet.frameWidth} / ${sheet.frameHeight}`,
      backgroundSize: `${sheet.columns * 100}% ${sheet.rows * 100}%`,
      backgroundPosition: `${share(index, sheet.columns)}% ${share(row, sheet.rows)}%`,
    }
  }
  const scale = size / sheet.frameWidth
  return {
    ...shared,
    width: size,
    height: sheet.frameHeight * scale,
    backgroundSize: `${sheet.columns * sheet.frameWidth * scale}px ${sheet.rows * sheet.frameHeight * scale}px`,
    backgroundPosition: `${-index * sheet.frameWidth * scale}px ${-row * sheet.frameHeight * scale}px`,
  }
}
