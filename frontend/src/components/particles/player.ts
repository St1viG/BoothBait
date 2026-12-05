import type { EffectName } from './effects.ts'
import type { ParticleAssets } from './loadParticleAssets.ts'
import { ParticleSystem } from './ParticleSystem.ts'
import { drawParticles, type SpriteSource } from './renderer.ts'
import { createTinter } from './tint.ts'

/** Longest step simulated at once, so particles do not jump after a stalled frame. */
const MAX_STEP_SECONDS = 0.1

export interface PlayerOptions {
  canvas: HTMLCanvasElement
  assets: ParticleAssets
  system?: ParticleSystem
  spriteFor?: SpriteSource
  requestFrame?: (frame: (timeMs: number) => void) => number
  cancelFrame?: (handle: number) => void
  pixelRatio?: () => number
  reducedMotion?: () => boolean
}

export interface ParticlePlayer {
  /** Plays an effect at a point on the canvas, in CSS pixels. The centre by default. */
  burst(effect: EffectName, x?: number, y?: number): void
  destroy(): void
}

export function createParticlePlayer({
  canvas,
  assets,
  system = new ParticleSystem(),
  spriteFor = createTinter(assets.textures),
  requestFrame = (frame) => requestAnimationFrame(frame),
  cancelFrame = (handle) => cancelAnimationFrame(handle),
  pixelRatio = () => window.devicePixelRatio,
  reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
}: PlayerOptions): ParticlePlayer {
  const context = canvas.getContext('2d')
  let pending: number | null = null
  let previousMs: number | null = null
  let destroyed = false

  function draw(context: CanvasRenderingContext2D) {
    const ratio = pixelRatio()
    const width = Math.round(canvas.clientWidth * ratio)
    const height = Math.round(canvas.clientHeight * ratio)
    // Setting a size clears the canvas and reallocates it, so only on change.
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    drawParticles(context, system.particles, spriteFor)
  }

  function frame(context: CanvasRenderingContext2D, timeMs: number) {
    const seconds = previousMs === null ? 0 : Math.min((timeMs - previousMs) / 1000, MAX_STEP_SECONDS)
    previousMs = timeMs
    system.update(seconds)
    draw(context)
    // Stop once nothing is left, to save the phone's battery.
    if (system.particles.length > 0) {
      pending = requestFrame((next) => frame(context, next))
    } else {
      pending = null
      previousMs = null
    }
  }

  return {
    burst(name, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
      if (destroyed || !context || reducedMotion()) return
      system.emit(assets.effects[name], x, y)
      pending ??= requestFrame((timeMs) => frame(context, timeMs))
    },
    destroy() {
      destroyed = true
      if (pending !== null) cancelFrame(pending)
      pending = null
      system.clear()
    },
  }
}
