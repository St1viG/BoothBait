// Reads the sprite sheets made in art/ (format in art/README.md).

export interface SpriteAnimation {
  row: number
  frames: number
  fps: number
  loop: boolean
}

export interface SpriteSheet {
  image: string
  frameWidth: number
  frameHeight: number
  columns: number
  rows: number
  animations: Record<string, SpriteAnimation>
}

/** Where a boss's sheet.json lives. Sprite folders are named by boss id. */
export function bossSheetUrl(bossId: string): string {
  return `/assets/sprites/bosses/${bossId}/sheet.json`
}

/** The image next to a sheet.json. */
export function sheetImageUrl(sheetUrl: string, sheet: SpriteSheet): string {
  return sheetUrl.slice(0, sheetUrl.lastIndexOf('/') + 1) + sheet.image
}

/** Which frame of an animation shows after `elapsedMs`. A one-shot animation stays on its last frame. */
export function frameAt(animation: SpriteAnimation, elapsedMs: number): number {
  const frame = Math.floor((Math.max(0, elapsedMs) * animation.fps) / 1000)
  return animation.loop ? frame % animation.frames : Math.min(frame, animation.frames - 1)
}

/** How long a one-shot animation plays. */
export function animationMs(animation: SpriteAnimation): number {
  return (animation.frames * 1000) / animation.fps
}

/** The background offset of a frame, in pixels of the sheet scaled by `scale`. */
export function framePosition(sheet: SpriteSheet, animation: SpriteAnimation, frame: number, scale: number): string {
  const x = -frame * sheet.frameWidth * scale
  const y = -animation.row * sheet.frameHeight * scale
  return `${x}px ${y}px`
}

export function isSpriteSheet(value: unknown): value is SpriteSheet {
  if (typeof value !== 'object' || value === null) return false
  const sheet = value as SpriteSheet
  return (
    typeof sheet.image === 'string' &&
    sheet.frameWidth > 0 &&
    sheet.frameHeight > 0 &&
    typeof sheet.animations === 'object' &&
    sheet.animations !== null
  )
}
