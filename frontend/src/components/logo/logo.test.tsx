import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { logoForBoss, logoPath, type LogoKind } from './glyphs.ts'
import { Logo } from './Logo.tsx'

const KINDS: LogoKind[] = ['jetbrains', 'clion', 'rustrover', 'pycharm', 'intellij', 'webstorm']

describe('logoPath', () => {
  it('draws every tile differently, inside the 64 unit square', () => {
    const paths = KINDS.map(logoPath)
    expect(new Set(paths).size).toBe(KINDS.length)
    for (const path of paths) {
      const numbers = (path.match(/-?\d+/g) ?? []).map(Number)
      expect(path.startsWith('M0 0h64v64h-64z')).toBe(true)
      expect(numbers.length).toBeGreaterThan(40)
    }
  })

  it('cuts the letters out of the solid square, keeping them inside it', () => {
    // Every corner of a cut-out lies in the square (8 to 56), where the letters and the bar are.
    for (const kind of KINDS) {
      const cuts = logoPath(kind).split('M').slice(5)
      expect(cuts.length).toBeGreaterThan(5)
      for (const cut of cuts) {
        const [x, y] = cut.match(/^(\d+) (\d+)/)!.slice(1).map(Number)
        expect(x).toBeGreaterThanOrEqual(8)
        expect(y).toBeGreaterThanOrEqual(8)
        expect(x).toBeLessThan(56)
        expect(y).toBeLessThan(56)
      }
    }
  })
})

describe('logoForBoss', () => {
  it('knows each boss by its id, and the others by nothing', () => {
    expect(logoForBoss('clion')).toBe('clion')
    expect(logoForBoss('intellij-idea')).toBe('intellij')
    expect(logoForBoss('webstorm')).toBe('webstorm')
    expect(logoForBoss('pycharm')).toBe('pycharm')
    expect(logoForBoss('rustrover')).toBe('rustrover')
    expect(logoForBoss('unknown')).toBeNull()
    expect(logoForBoss(undefined)).toBeNull()
  })
})

describe('Logo', () => {
  it('is left out for screen readers unless it is named', () => {
    expect(renderToStaticMarkup(<Logo kind="clion" material="stamp" />)).toContain('aria-hidden="true"')
    const named = renderToStaticMarkup(<Logo kind="clion" material="stamp" labelled />)
    expect(named).toContain('role="img"')
    expect(named).toContain('aria-label="CLion logo"')
    expect(named).not.toContain('aria-hidden')
  })

  it('takes the class of its material, its size and its turn', () => {
    const html = renderToStaticMarkup(<Logo kind="webstorm" material="engraved" size={30} tilt={5} />)
    expect(html).toContain('logo logo--engraved')
    expect(html).toContain('width="30"')
    expect(html).toContain('--logo-tilt:5deg')
  })
})
