import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { iconUrls } from '../../src/components/ui/icons.ts'
import { listFiles, readText, uiDir } from './files.ts'

const iconsDir = join(uiDir, 'icons')
const files = listFiles(iconsDir, '.svg')

describe('icons', () => {
  it('registers every icon file under its own name', () => {
    expect(Object.keys(iconUrls).sort()).toEqual(files.map((file) => file.replace('.svg', '')))
  })

  it.each(files)('%s is a self-contained 24 by 24 mask', (file) => {
    const svg = readText(join(iconsDir, file))
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(svg).toContain('viewBox="0 0 24 24"')
    expect(svg).toMatch(/<path [^>]*d="M/i)
    expect(svg).not.toMatch(/<script|href=|<image/)
  })
})
