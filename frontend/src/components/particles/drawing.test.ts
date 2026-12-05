import { describe, expect, it, vi } from 'vitest'
import type { Particle } from './ParticleSystem.ts'
import { type DrawingContext, drawParticles } from './renderer.ts'
import { createTinter } from './tint.ts'

const particle: Particle = {
  x: 30,
  y: 40,
  vx: 0,
  vy: 0,
  rotation: 1.5,
  spin: 0,
  size: 10,
  gravity: 0,
  texture: 'spark',
  color: '#ff0000',
  ageMs: 80,
  lifetimeMs: 100,
}

function fakeContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
  }
}

describe('drawParticles', () => {
  it('draws each sprite centred on its particle, turned and faded', () => {
    const context = fakeContext()
    const sprite = {} as CanvasImageSource
    drawParticles(context as unknown as DrawingContext, [particle], () => sprite)
    expect(context.translate).toHaveBeenCalledWith(30, 40)
    expect(context.rotate).toHaveBeenCalledWith(1.5)
    expect(context.drawImage).toHaveBeenCalledWith(sprite, -5, -5, 10, 10)
    expect(context.globalAlpha).toBeCloseTo(0.5)
    expect(context.fillRect).not.toHaveBeenCalled()
  })

  it('draws a square in the particle colour when there is no sprite', () => {
    const context = fakeContext()
    drawParticles(context as unknown as DrawingContext, [particle], () => null)
    expect(context.fillStyle).toBe('#ff0000')
    expect(context.fillRect).toHaveBeenCalledWith(-5, -5, 10, 10)
  })

  it('restores the context after every particle', () => {
    const context = fakeContext()
    drawParticles(context as unknown as DrawingContext, [particle, particle], () => null)
    expect(context.save).toHaveBeenCalledTimes(2)
    expect(context.restore).toHaveBeenCalledTimes(2)
  })
})

describe('createTinter', () => {
  function setUp() {
    const context = fakeContext()
    const createCanvas = vi.fn(() => ({ getContext: () => context }) as unknown as HTMLCanvasElement)
    const image = {} as CanvasImageSource
    return { context, createCanvas, image, spriteFor: createTinter({ spark: image }, createCanvas) }
  }

  it('paints the colour into the shape of the texture', () => {
    const { context, image, spriteFor } = setUp()
    expect(spriteFor('spark', '#00ff00')).toMatchObject({ width: 64, height: 64 })
    expect(context.drawImage).toHaveBeenCalledWith(image, 0, 0, 64, 64)
    expect(context.globalCompositeOperation).toBe('source-in')
    expect(context.fillStyle).toBe('#00ff00')
  })

  it('paints each texture and colour pair only once', () => {
    const { createCanvas, spriteFor } = setUp()
    const first = spriteFor('spark', '#00ff00')
    expect(spriteFor('spark', '#00ff00')).toBe(first)
    expect(spriteFor('spark', '#0000ff')).not.toBe(first)
    expect(createCanvas).toHaveBeenCalledTimes(2)
  })

  it('has no sprite for a texture that did not load', () => {
    const { createCanvas, spriteFor } = setUp()
    expect(spriteFor('shard', '#00ff00')).toBeNull()
    expect(createCanvas).not.toHaveBeenCalled()
  })
})
