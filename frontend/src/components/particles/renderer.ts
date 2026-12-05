import { opacity, type Particle } from './ParticleSystem.ts'

export type SpriteSource = (texture: string, color: string) => CanvasImageSource | null

export type DrawingContext = Pick<
  CanvasRenderingContext2D,
  'save' | 'restore' | 'translate' | 'rotate' | 'drawImage' | 'fillRect' | 'fillStyle' | 'globalAlpha'
>

export function drawParticles(context: DrawingContext, particles: readonly Particle[], spriteFor: SpriteSource) {
  for (const particle of particles) {
    const { x, y, rotation, size, texture, color } = particle
    const sprite = spriteFor(texture, color)

    context.save()
    context.globalAlpha = opacity(particle)
    context.translate(x, y)
    context.rotate(rotation)
    if (sprite) {
      context.drawImage(sprite, -size / 2, -size / 2, size, size)
    } else {
      // A texture that failed to load still shows, as a plain square.
      context.fillStyle = color
      context.fillRect(-size / 2, -size / 2, size, size)
    }
    context.restore()
  }
}
