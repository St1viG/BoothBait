import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Every test gets fresh modules, because the warm-up remembers what it has started.
const loadBattleChunk = vi.fn(async () => ({}))
const loadResultChunk = vi.fn(async () => ({}))
const loadProfileChunk = vi.fn(async () => ({}))
const loadParticleAssets = vi.fn(async () => ({ effects: {}, textures: {} }))

vi.mock('../../lib/screenChunks.ts', () => ({
  loadBattleChunk: () => loadBattleChunk(),
  loadResultChunk: () => loadResultChunk(),
  loadProfileChunk: () => loadProfileChunk(),
  warm: (load: () => Promise<unknown>) => void load().catch(() => {}),
}))
vi.mock('../../components/particles/loadParticleAssets.ts', () => ({ loadParticleAssets: () => loadParticleAssets() }))

const sheet = { image: 'sheet.png', frameWidth: 8, frameHeight: 8, columns: 1, rows: 1, animations: {} }
const images: string[] = []

class FakeImage {
  set src(url: string) {
    images.push(url)
  }
  decode() {
    return Promise.resolve()
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  images.length = 0
  vi.stubGlobal('Image', FakeImage)
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(sheet))))
})

afterEach(() => vi.unstubAllGlobals())

describe('warmBattle', () => {
  it('fetches the fight code, the backdrop, the boss sheet with its picture and the particle textures', async () => {
    const { warmBattle } = await import('./preload.ts')
    warmBattle('clion')
    await settle()

    expect(loadBattleChunk).toHaveBeenCalledTimes(1)
    expect(loadParticleAssets).toHaveBeenCalledTimes(1)
    expect(images.sort()).toEqual(['/assets/backgrounds/cave.gif', '/assets/sprites/bosses/clion/sheet.png'])
  })

  it('does each download once, however often the screen asks', async () => {
    const { warmBattle } = await import('./preload.ts')
    warmBattle('clion')
    warmBattle('clion')
    warmBattle('pycharm')
    await settle()

    expect(loadBattleChunk).toHaveBeenCalledTimes(1)
    expect(loadParticleAssets).toHaveBeenCalledTimes(1)
    // The backdrop and two bosses, not one picture per call.
    expect(images).toHaveLength(3)
  })

  it('tries a sheet again later when its download failed', async () => {
    const failing = vi
      .fn()
      .mockResolvedValueOnce(new Response('no', { status: 500 }))
      .mockImplementation(async () => new Response(JSON.stringify(sheet)))
    vi.stubGlobal('fetch', failing)
    const { warmBattle } = await import('./preload.ts')

    warmBattle('rustrover')
    await settle()
    expect(images).toHaveLength(1) // only the backdrop got through

    warmBattle('rustrover')
    await settle()
    expect(images).toHaveLength(2)
  })
})

describe('warmAfterBattle', () => {
  it('fetches the result and profile screens, once', async () => {
    const { warmAfterBattle } = await import('./preload.ts')
    warmAfterBattle()
    warmAfterBattle()
    await settle()

    expect(loadResultChunk).toHaveBeenCalledTimes(1)
    expect(loadProfileChunk).toHaveBeenCalledTimes(1)
    expect(loadBattleChunk).not.toHaveBeenCalled()
  })
})
