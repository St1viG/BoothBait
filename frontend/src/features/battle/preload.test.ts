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
  it('fetches the fight code, both sprite sheets with their pictures and the particle textures', async () => {
    const { warmBattle } = await import('./preload.ts')
    warmBattle('clion', 'red')
    await settle()

    expect(loadBattleChunk).toHaveBeenCalledTimes(1)
    expect(loadParticleAssets).toHaveBeenCalledTimes(1)
    expect(images.sort()).toEqual(['/assets/sprites/bosses/clion/sheet.png', '/assets/sprites/player/red/sheet.png'])
  })

  it('does each download once, however often the screen asks', async () => {
    const { warmBattle } = await import('./preload.ts')
    warmBattle('clion', 'red')
    warmBattle('clion', 'red')
    warmBattle('pycharm', 'red')
    await settle()

    expect(loadBattleChunk).toHaveBeenCalledTimes(1)
    expect(loadParticleAssets).toHaveBeenCalledTimes(1)
    // Two bosses and one player colour: three sheets, not six.
    expect(images).toHaveLength(3)
  })

  it('tries a sheet again later when its download failed', async () => {
    const failing = vi
      .fn()
      .mockResolvedValueOnce(new Response('no', { status: 500 }))
      .mockImplementation(async () => new Response(JSON.stringify(sheet)))
    vi.stubGlobal('fetch', failing)
    const { warmBattle } = await import('./preload.ts')

    warmBattle('rustrover', 'blue')
    await settle()
    expect(images).toHaveLength(1) // only the player sheet got through

    warmBattle('rustrover', 'blue')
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
