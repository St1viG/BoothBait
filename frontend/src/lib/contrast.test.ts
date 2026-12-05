import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { blend, contrastRatio, readColorTokens } from './contrast.ts'

describe('contrastRatio', () => {
  it('is 21 for black on white, 1 for the same colour, and does not depend on the order', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#336699', '#336699')).toBe(1)
    expect(contrastRatio('#8ab4ff', '#14161d')).toBeCloseTo(contrastRatio('#14161d', '#8ab4ff'), 10)
  })

  it('matches a known pair: #777 on white is just under 4.5', () => {
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  it('rejects a colour it cannot read', () => {
    expect(() => contrastRatio('red', '#ffffff')).toThrow('#rrggbb')
  })
})

describe('blend', () => {
  it('mixes by opacity', () => {
    expect(blend('#ffffff', '#000000', 0.5)).toBe('#808080')
    expect(blend('#123456', '#abcdef', 1)).toBe('#123456')
    expect(blend('#123456', '#abcdef', 0)).toBe('#abcdef')
  })
})

/**
 * The theme is restyled later (`assets/ui/README.md`). The player app relies on these pairs: text
 * of at least 4.5:1 (WCAG AA) and the fills of the health bars and the timer of at least 3:1
 * against the panels they sit on. A new palette that breaks one fails here instead of on a phone.
 */
describe('the theme', () => {
  const css = readFileSync(join(import.meta.dirname, '../assets/ui/theme.css'), 'utf8')
  const color = readColorTokens(css)
  const grounds = ['bb-color-bg', 'bb-color-surface', 'bb-color-track']

  it('declares the colours the screens use', () => {
    for (const name of ['bg', 'surface', 'track', 'border', 'text', 'text-muted', 'primary', 'success', 'warning', 'danger', 'on-fill']) {
      expect(color[`bb-color-${name}`], name).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it.each(['text', 'text-muted', 'primary', 'success', 'warning', 'danger'])('%s is readable on every ground', (name) => {
    for (const ground of grounds) {
      expect(contrastRatio(color[`bb-color-${name}`], color[ground]), `${name} on ${ground}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(['primary', 'danger', 'warning', 'success'])('the dark text on a %s fill is readable', (fill) => {
    expect(contrastRatio(color['bb-color-on-fill'], color[`bb-color-${fill}`])).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps the small labels of the buttons readable when they are drawn at 80%', () => {
    // The letter in front of an answer is drawn at 0.8 opacity.
    const surface = color['bb-color-surface']
    expect(contrastRatio(blend(color['bb-color-text'], surface, 0.8), surface)).toBeGreaterThanOrEqual(4.5)
    const primary = color['bb-color-primary']
    expect(contrastRatio(blend(color['bb-color-on-fill'], primary, 0.8), primary)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['primary', 'success', 'warning', 'danger'])('the %s fill stands out from the dark track and panels', (name) => {
    for (const ground of grounds) {
      expect(contrastRatio(color[`bb-color-${name}`], color[ground]), `${name} on ${ground}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('has a border that is visible on the dark track, where the input sits (3:1)', () => {
    expect(contrastRatio(color['bb-color-border'], color['bb-color-track'])).toBeGreaterThanOrEqual(3)
  })
})
