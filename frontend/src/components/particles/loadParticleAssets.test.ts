import { afterEach, describe, expect, it, vi } from 'vitest'
import { EFFECT_NAMES } from './effects.ts'
import { loadParticleAssets } from './loadParticleAssets.ts'

const effect = {
  count: 1,
  textures: ['square'],
  colors: ['#ffffff'],
  lifetimeMs: [1, 2],
  speed: [1, 2],
  angleDeg: [0, 1],
  size: [1, 2],
  spinDeg: [0, 1],
  gravity: 0,
}

const file = {
  textures: { square: 'square.svg', broken: 'broken.svg' },
  effects: Object.fromEntries(EFFECT_NAMES.map((name) => [name, effect])),
}

const serve = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status })

const image = {} as CanvasImageSource

afterEach(() => vi.restoreAllMocks())

describe('loadParticleAssets', () => {
  it('loads the effects and textures from the particles folder', async () => {
    const fetchFile = vi.fn(serve(file))
    const loadImage = vi.fn(async () => image)
    await loadParticleAssets({ baseUrl: '/p/', fetchFile, loadImage })
    expect(fetchFile).toHaveBeenCalledWith('/p/effects.json')
    expect(loadImage).toHaveBeenCalledWith('/p/square.svg')
  })

  it('carries on without a texture that fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const assets = await loadParticleAssets({
      fetchFile: serve(file),
      loadImage: async (url) => {
        if (url.endsWith('broken.svg')) throw new Error('no such file')
        return image
      },
    })
    expect(Object.keys(assets.textures)).toEqual(['square'])
    expect(warn).toHaveBeenCalledOnce()
  })

  it('fails when the effects file is missing', async () => {
    await expect(loadParticleAssets({ fetchFile: serve({}, 404) })).rejects.toThrow('HTTP 404')
  })

  it('fails when the effects file is wrong', async () => {
    await expect(loadParticleAssets({ fetchFile: serve({ textures: {} }) })).rejects.toThrow('effects.json')
  })
})
