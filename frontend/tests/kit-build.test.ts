import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { listFiles } from './assets/files.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = mkdtempSync(join(tmpdir(), 'boothbait-kit-'))

// The game does not import the kit yet, so `npm run build` alone would not notice it breaking.
describe('production build of the kit preview', () => {
  let css = ''

  beforeAll(async () => {
    await build({
      root,
      configFile: join(root, 'vite.config.ts'),
      logLevel: 'error',
      build: { outDir, emptyOutDir: true, rolldownOptions: { input: join(root, 'kit.html') } },
    })
    css = listFiles(outDir, '.css')
      .map((file) => readFileSync(join(outDir, file), 'utf8'))
      .join('\n')
  }, 60_000)

  afterAll(() => rmSync(outDir, { recursive: true, force: true }))

  it('bundles the styles of every component', () => {
    for (const name of ['.bb-root', '.bb-button', '.bb-panel', '.bb-health', '.bb-icon', '.bb-particles']) {
      expect(css).toContain(name)
    }
  })

  it('ships every font and particle file its pages ask for', () => {
    const fonts = [...css.matchAll(/url\(["']?(\/assets\/fonts\/[^"')]+)/g)].map((match) => match[1])
    expect(fonts).toHaveLength(6)
    for (const url of fonts) expect(existsSync(join(outDir, url)), url).toBe(true)
    expect(existsSync(join(outDir, 'assets/particles/effects.json'))).toBe(true)
  })
})
