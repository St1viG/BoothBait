import { describe, expect, it, vi } from 'vitest'
import { EFFECT_NAMES, type ParticleEffect } from './effects.ts'
import type { ParticleAssets } from './loadParticleAssets.ts'
import { ParticleSystem } from './ParticleSystem.ts'
import { createParticlePlayer, type PlayerOptions } from './player.ts'

const effect: ParticleEffect = {
  count: 4,
  textures: ['square'],
  colors: ['#ffffff'],
  lifetimeMs: [200, 200],
  speed: [100, 100],
  angleDeg: [0, 0],
  size: [4, 4],
  spinDeg: [0, 0],
  gravity: 0,
}

const assets: ParticleAssets = {
  effects: Object.fromEntries(EFFECT_NAMES.map((name) => [name, effect])) as ParticleAssets['effects'],
  textures: {},
}

/** A player on a 200 by 100 canvas whose animation frames only run when a test steps them. */
function setUp(options: Partial<PlayerOptions> = {}) {
  const context = {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    setTransform: vi.fn(),
  }
  const canvas = { clientWidth: 200, clientHeight: 100, width: 300, height: 150, getContext: () => context }
  const queue = new Map<number, (timeMs: number) => void>()
  let lastHandle = 0
  const system = new ParticleSystem()
  const player = createParticlePlayer({
    canvas: canvas as unknown as HTMLCanvasElement,
    assets,
    system,
    spriteFor: () => null,
    requestFrame: (frame) => {
      queue.set(++lastHandle, frame)
      return lastHandle
    },
    cancelFrame: (handle) => queue.delete(handle),
    pixelRatio: () => 2,
    reducedMotion: () => false,
    ...options,
  })
  const step = (timeMs: number) => {
    const frames = [...queue.values()]
    queue.clear()
    for (const frame of frames) frame(timeMs)
  }
  return { player, system, context, canvas, queue, step }
}

describe('createParticlePlayer', () => {
  it('does nothing until an effect is asked for', () => {
    expect(setUp().queue.size).toBe(0)
  })

  it('bursts at the centre by default, or where it is told to', () => {
    const { player, system } = setUp()
    player.burst('hit')
    player.burst('crit', 5, 6)
    expect(system.particles[0]).toMatchObject({ x: 100, y: 50 })
    expect(system.particles.at(-1)).toMatchObject({ x: 5, y: 6 })
  })

  it('runs one animation loop however many effects overlap', () => {
    const { player, queue } = setUp()
    player.burst('hit')
    player.burst('hit')
    expect(queue.size).toBe(1)
  })

  it('draws at the screen density of the device', () => {
    const { player, canvas, context, step } = setUp()
    player.burst('hit')
    step(1000)
    expect(canvas).toMatchObject({ width: 400, height: 200 })
    expect(context.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0)
    expect(context.fillRect).toHaveBeenCalledTimes(4)
  })

  it('animates until the particles die, then clears the canvas and stops', () => {
    const { player, system, context, queue, step } = setUp()
    player.burst('hit')
    for (const timeMs of [1000, 1090, 1180]) step(timeMs)
    expect(system.particles).toHaveLength(4)
    step(1270)
    expect(system.particles).toHaveLength(0)
    expect(queue.size).toBe(0)
    expect(context.clearRect).toHaveBeenCalledTimes(4)
    expect(context.fillRect).toHaveBeenCalledTimes(12)
  })

  it('starts a new loop for a later effect without counting the idle time', () => {
    const { player, system, step } = setUp()
    player.burst('hit')
    for (const timeMs of [0, 100, 200]) step(timeMs)
    player.burst('hit')
    step(60_000)
    expect(system.particles[0].ageMs).toBe(0)
  })

  it('does not jump ahead after a stalled frame', () => {
    const { player, system, step } = setUp()
    player.burst('hit')
    step(0)
    step(5000)
    expect(system.particles[0].ageMs).toBeCloseTo(100)
  })

  it('stays still for people who ask for reduced motion', () => {
    const { player, system, queue } = setUp({ reducedMotion: () => true })
    player.burst('capture')
    expect(system.particles).toHaveLength(0)
    expect(queue.size).toBe(0)
  })

  it('stops the loop and ignores effects once destroyed', () => {
    const { player, system, queue } = setUp()
    player.burst('hit')
    player.destroy()
    expect(queue.size).toBe(0)
    player.burst('hit')
    expect(system.particles).toHaveLength(0)
    expect(queue.size).toBe(0)
  })
})
