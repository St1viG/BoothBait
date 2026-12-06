import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = join(import.meta.dirname, '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

/**
 * The first download holds only the first screens. One static import of a lazy screen anywhere
 * (even a type-only helper through `index.ts`) pulls it back in, and the bundler only warns.
 */
describe('code splitting', () => {
  const lazyFeatures = ['battle', 'result', 'profile', 'camp', 'scanner']

  it.each(lazyFeatures)('nothing outside features/%s imports it statically, apart from the chunk loaders', (feature) => {
    const folder = join(src, 'features', feature)
    const importers = sourceFiles(src).filter((file) => {
      if (file.startsWith(folder + sep) || relative(src, file).split(sep).join('/') === 'lib/screenChunks.ts') return false
      const text = readFileSync(file, 'utf8')
      const targets = [...text.matchAll(/^(?:import|export)[^'"]*['"]([^'"]+)['"]/gm)].map((match) => match[1]).filter((target) => target.startsWith('.'))
      return targets.some((target) => {
        const resolved = resolve(dirname(file), target)
        // `preload.ts` is the one file of the fight that the first screens may import: it holds no screen code.
        if (resolved === join(folder, 'preload.ts')) return false
        const from = relative(src, file).split(sep).join('/')
        // The Camp loads late too, and holds the profile's email form.
        if (from.startsWith('features/camp/') && feature === 'profile') return false
        // The result screen, the hub, the Camp and the booth's screen show a boss with the fight's sprite player, which is small and holds no screen code.
        const showsBosses = /^features\/(result|hub|camp|booth)\//.test(from)
        if (showsBosses && ['Sprite.tsx', 'sprites.ts'].some((name) => resolved === join(folder, name))) return false
        return resolved === folder || resolved.startsWith(folder + sep)
      })
    })
    expect(importers.map((file) => relative(src, file))).toEqual([])
  })

  it('imports the lazy screens only through the chunk loaders', () => {
    const loaders = readFileSync(join(src, 'lib/screenChunks.ts'), 'utf8')
    for (const feature of lazyFeatures) expect(loaders).toContain(`import('../features/${feature}/index.ts')`)
  })

  it('keeps the particle code out of the first screens, which only need the texture loader', () => {
    const preload = readFileSync(join(src, 'features/battle/preload.ts'), 'utf8')
    expect(preload).toContain("components/particles/loadParticleAssets.ts'")
    expect(preload).not.toContain("components/particles/index.ts'")
  })
})
