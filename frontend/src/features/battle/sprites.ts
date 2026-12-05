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
export const playerSheetUrl = (color: string) => `/assets/sprites/player/${color}/sheet.json`

const cache = new Map<string, Promise<SpriteSheet>>()

/** Loads a sheet's frame data once. Rows and frame counts change when real art arrives, so they are read, not hard-coded. */
export function loadSheet(url: string): Promise<SpriteSheet> {
  let sheet = cache.get(url)
  if (!sheet) {
    sheet = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`)
      return (await response.json()) as SpriteSheet
    })
    // A failed load is tried again the next time.
    sheet.catch(() => cache.delete(url))
    cache.set(url, sheet)
  }
  return sheet
}

/** The CSS that shows one frame of an animation, scaled so a frame is `size` pixels wide. */
export function frameStyle(
  sheet: SpriteSheet,
  sheetUrl: string,
  animation: string,
  frame: number,
  size: number,
): Record<string, string | number> {
  const clip = sheet.animations[animation] ?? sheet.animations.idle
  const scale = size / sheet.frameWidth
  const row = clip?.row ?? 0
  const index = Math.min(Math.max(0, frame), Math.max(0, (clip?.frames ?? 1) - 1))
  const folder = sheetUrl.slice(0, sheetUrl.lastIndexOf('/') + 1)
  return {
    width: size,
    height: sheet.frameHeight * scale,
    backgroundImage: `url("${folder}${sheet.image}")`,
    backgroundSize: `${sheet.columns * sheet.frameWidth * scale}px ${sheet.rows * sheet.frameHeight * scale}px`,
    backgroundPosition: `${-index * sheet.frameWidth * scale}px ${-row * sheet.frameHeight * scale}px`,
    imageRendering: 'pixelated',
  }
}
