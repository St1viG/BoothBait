import type { ParticleEffect, Range } from './effects.ts'

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  /** Radians, and radians per second for the spin. */
  rotation: number
  spin: number
  size: number
  gravity: number
  texture: string
  color: string
  ageMs: number
  lifetimeMs: number
}

/** Enough for several bursts at once while staying smooth on a phone. */
export const MAX_PARTICLES = 400

/** The last part of a particle's life, over which it fades out. */
const FADE_SHARE = 0.4

const radians = (degrees: number) => (degrees * Math.PI) / 180

export function opacity({ ageMs, lifetimeMs }: Particle): number {
  return Math.min(1, Math.max(0, (1 - ageMs / lifetimeMs) / FADE_SHARE))
}

/** Moves particles. It knows nothing about the screen; see renderer.ts for drawing. */
export class ParticleSystem {
  particles: Particle[] = []
  #random: () => number
  #max: number

  constructor(random: () => number = Math.random, max = MAX_PARTICLES) {
    this.#random = random
    this.#max = max
  }

  emit(effect: ParticleEffect, x: number, y: number): void {
    for (let index = 0; index < effect.count; index++) {
      this.particles.push(this.#spawn(effect, x, y))
    }
    // The oldest go first, so the newest event is always visible.
    this.particles.splice(0, Math.max(0, this.particles.length - this.#max))
  }

  update(seconds: number): void {
    for (const particle of this.particles) {
      particle.vy += particle.gravity * seconds
      particle.x += particle.vx * seconds
      particle.y += particle.vy * seconds
      particle.rotation += particle.spin * seconds
      particle.ageMs += seconds * 1000
    }
    this.particles = this.particles.filter((particle) => particle.ageMs < particle.lifetimeMs)
  }

  clear(): void {
    this.particles = []
  }

  #spawn(effect: ParticleEffect, x: number, y: number): Particle {
    const between = ([min, max]: Range) => min + (max - min) * this.#random()
    const pick = (items: string[]) => items[Math.floor(this.#random() * items.length)]
    const angle = radians(between(effect.angleDeg))
    const speed = between(effect.speed)

    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rotation: radians(between(effect.angleDeg)),
      spin: radians(between(effect.spinDeg)),
      size: between(effect.size),
      gravity: effect.gravity,
      texture: pick(effect.textures),
      color: pick(effect.colors),
      ageMs: 0,
      lifetimeMs: between(effect.lifetimeMs),
    }
  }
}
