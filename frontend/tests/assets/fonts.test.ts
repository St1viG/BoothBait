import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { listFiles, publicDir, readText, uiDir } from './files.ts'

const fontsDir = join(publicDir, 'assets/fonts')

interface FontFace {
  family: string
  url: string
  ranges: [number, number][]
}

function property(block: string, name: string): string {
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(block)
  if (!match) throw new Error(`@font-face without ${name}`)
  return match[1].trim()
}

const faces: FontFace[] = [...readText(join(uiDir, 'fonts.css')).matchAll(/@font-face\s*{([^}]*)}/g)].map(
  ([, block]) => ({
    family: property(block, 'font-family').replaceAll("'", ''),
    url: /url\('([^']+)'\)/.exec(property(block, 'src'))![1],
    ranges: property(block, 'unicode-range')
      .split(',')
      .map((range) => {
        const [from, to = from] = range.trim().slice('U+'.length).split('-')
        return [parseInt(from, 16), parseInt(to, 16)]
      }),
  }),
)

// The families that show player names and question text.
const textFamilies = ['Pixelify Sans', 'JetBrains Mono']
// Silkscreen only draws small English labels, Jacquard 24 only headings.
const families = [...textFamilies, 'Silkscreen', 'Jacquard 24']

describe('fonts', () => {
  it('declares exactly the chosen families', () => {
    expect(new Set(faces.map((face) => face.family))).toEqual(new Set(families))
  })

  it('points every @font-face at a WOFF2 file that exists', () => {
    for (const { url } of faces) {
      const path = join(publicDir, url)
      expect(existsSync(path), url).toBe(true)
      expect(readFileSync(path).subarray(0, 4).toString('latin1'), url).toBe('wOF2')
    }
  })

  it('declares every shipped font file', () => {
    const declared = faces.map((face) => face.url.replace('/assets/fonts/', '')).sort()
    expect(declared).toEqual(listFiles(fontsDir, '.woff2'))
  })

  it.each(textFamilies)('covers Serbian Latin and Cyrillic player names in %s', (family) => {
    const ranges = faces.filter((face) => face.family === family).flatMap((face) => face.ranges)
    for (const character of 'AzČčĆćŠšŽžĐđЂђЉљЊњЋћЏџ') {
      const code = character.codePointAt(0)!
      expect(
        ranges.some(([from, to]) => code >= from && code <= to),
        `${family} is missing ${character}`,
      ).toBe(true)
    }
  })

  it('keeps ligatures off, on buttons too', () => {
    expect(readText(join(uiDir, 'theme.css'))).toMatch(/:root,\s*\.bb-button\s*{\s*font-variant-ligatures: none;/)
  })

  it.each(['pixelify-sans', 'jetbrains-mono', 'silkscreen'])('ships the licence next to %s', (folder) => {
    expect(readText(join(fontsDir, folder, 'OFL.txt'))).toContain('SIL OPEN FONT LICENSE Version 1.1')
  })
})
