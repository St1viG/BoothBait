import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EFFECT_NAMES, parseEffectsFile } from '../../src/components/particles/effects.ts'
import { loadParticleAssets } from '../../src/components/particles/loadParticleAssets.ts'
import { ParticleSystem } from '../../src/components/particles/ParticleSystem.ts'
import { listFiles, publicDir, readText } from './files.ts'

const particlesDir = join(publicDir, 'assets/particles')
const file = parseEffectsFile(JSON.parse(readText(join(particlesDir, 'effects.json'))))

/** Serves the shipped files the way the web server would. */
const fromPublic = async (url: string) => new Response(readText(join(publicDir, url)))

describe('shipped particles', () => {
  it('lists exactly the texture files that exist', () => {
    expect(Object.values(file.textures).sort()).toEqual(
      listFiles(particlesDir, '.svg'),
    )
  })

  it('uses every texture in some effect', () => {
    const used = new Set(Object.values(file.effects).flatMap((effect) => effect.textures))
    expect([...used].sort()).toEqual(Object.keys(file.textures).sort())
  })

  it.each(Object.values(file.textures))('%s is a sized white shape that can be tinted', (path) => {
    const svg = readText(join(particlesDir, path))
    expect(svg).toMatch(/<svg [^>]*width="\d+" height="\d+"/)
    expect(svg).toContain('fill="#fff"')
  })

  it.each(EFFECT_NAMES)('%s bursts and has fully died within two seconds', (name) => {
    const system = new ParticleSystem()
    system.emit(file.effects[name], 0, 0)
    expect(system.particles).toHaveLength(file.effects[name].count)
    system.update(2)
    expect(system.particles).toHaveLength(0)
  })

  it('loads by path, with every texture', async () => {
    const requested: string[] = []
    const assets = await loadParticleAssets({
      baseUrl: '/assets/particles/',
      fetchFile: fromPublic,
      loadImage: async (url) => {
        requested.push(url)
        readText(join(publicDir, url))
        return {} as CanvasImageSource
      },
    })
    expect(Object.keys(assets.textures).sort()).toEqual(['circle', 'shard', 'spark', 'square'])
    expect(requested).toContain('/assets/particles/textures/spark.svg')
    expect(assets.effects).toEqual(file.effects)
  })
})
