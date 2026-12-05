import type { SpriteSource } from './renderer.ts'

const SPRITE_PIXELS = 64

/** Paints each white texture in each colour once, and reuses the result. */
export function createTinter(
  textures: Record<string, CanvasImageSource>,
  createCanvas: () => HTMLCanvasElement = () => document.createElement('canvas'),
): SpriteSource {
  const painted = new Map<string, HTMLCanvasElement | null>()

  function paint(texture: string, color: string) {
    const image = textures[texture]
    if (!image) return null
    const canvas = createCanvas()
    canvas.width = SPRITE_PIXELS
    canvas.height = SPRITE_PIXELS
    const context = canvas.getContext('2d')
    if (!context) return null
    context.drawImage(image, 0, 0, SPRITE_PIXELS, SPRITE_PIXELS)
    // Keep the texture's shape and replace its colour.
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = color
    context.fillRect(0, 0, SPRITE_PIXELS, SPRITE_PIXELS)
    return canvas
  }

  return (texture, color) => {
    const key = `${texture} ${color}`
    let sprite = painted.get(key)
    if (sprite === undefined) {
      sprite = paint(texture, color)
      painted.set(key, sprite)
    }
    return sprite
  }
}
