import { describe, expect, it } from 'vitest'
import type { ParticleEffect } from './effects.ts'
import { opacity, ParticleSystem } from './ParticleSystem.ts'

const effect: ParticleEffect = {
  count: 3,
  textures: ['square', 'spark'],
  colors: ['#ffffff', '#000000'],
  lifetimeMs: [500, 1000],
  speed: [100, 200],
  angleDeg: [0, 360],
  size: [4, 8],
  spinDeg: [-90, 90],
  gravity: 100,
}

/** One particle with a known path: 100 px/s in a fixed direction. */
const aimed = (angle: number, gravity: number): ParticleEffect => ({
  ...effect,
  count: 1,
  speed: [100, 100],
  angleDeg: [angle, angle],
  lifetimeMs: [1000, 1000],
  gravity,
})

describe('ParticleSystem', () => {
  it('emits a burst at the given point', () => {
    const system = new ParticleSystem()
    system.emit(effect, 10, 20)
    expect(system.particles).toHaveLength(3)
    for (const particle of system.particles) {
      expect(particle).toMatchObject({ x: 10, y: 20, ageMs: 0 })
    }
  })

  it.each([
    ['the lowest', 0, { size: 4, lifetimeMs: 500, texture: 'square', color: '#ffffff' }],
    ['the highest', 0.999999, { size: 8, lifetimeMs: 1000, texture: 'spark', color: '#000000' }],
  ])('takes values from %s end of each range', (_, random, expected) => {
    const system = new ParticleSystem(() => random)
    system.emit(effect, 0, 0)
    const [particle] = system.particles
    expect(particle.size).toBeCloseTo(expected.size, 3)
    expect(particle.lifetimeMs).toBeCloseTo(expected.lifetimeMs, 2)
    expect(particle).toMatchObject({ texture: expected.texture, color: expected.color })
    expect(Math.hypot(particle.vx, particle.vy)).toBeCloseTo(random === 0 ? 100 : 200, 3)
  })

  it('reads angles clockwise from the right, so 90 degrees is down', () => {
    const system = new ParticleSystem()
    system.emit(aimed(90, 0), 0, 0)
    system.update(0.5)
    expect(system.particles[0].x).toBeCloseTo(0)
    expect(system.particles[0].y).toBeCloseTo(50)
  })

  it('pulls particles down with gravity, and lifts them when it is negative', () => {
    for (const gravity of [200, -200]) {
      const system = new ParticleSystem()
      system.emit(aimed(0, gravity), 0, 0)
      system.update(0.1)
      system.update(0.1)
      expect(Math.sign(system.particles[0].y)).toBe(Math.sign(gravity))
      expect(system.particles[0].x).toBeCloseTo(20)
    }
  })

  it('removes particles once their lifetime is over', () => {
    const system = new ParticleSystem()
    system.emit(aimed(0, 0), 0, 0)
    system.update(0.999)
    expect(system.particles).toHaveLength(1)
    system.update(0.002)
    expect(system.particles).toHaveLength(0)
  })

  it('drops the oldest particles when full', () => {
    const system = new ParticleSystem(Math.random, 5)
    system.emit(effect, 1, 0)
    system.emit(effect, 2, 0)
    expect(system.particles.map((particle) => particle.x)).toEqual([1, 1, 2, 2, 2])
  })

  it('can be emptied', () => {
    const system = new ParticleSystem()
    system.emit(effect, 0, 0)
    system.clear()
    expect(system.particles).toEqual([])
  })
})

describe('opacity', () => {
  it('stays solid for most of a life, then fades to nothing', () => {
    const system = new ParticleSystem()
    system.emit(aimed(0, 0), 0, 0)
    const [particle] = system.particles
    const at = (ageMs: number) => opacity({ ...particle, ageMs })
    expect(at(0)).toBe(1)
    expect(at(600)).toBe(1)
    expect(at(800)).toBeCloseTo(0.5)
    expect(at(1000)).toBe(0)
    expect(at(1200)).toBe(0)
  })
})
