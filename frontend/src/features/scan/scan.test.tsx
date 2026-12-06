import { describe, expect, it } from 'vitest'
import { round, scanResult } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import { JoinScreen } from './JoinScreen.tsx'
import { ScanScreen } from './ScanScreen.tsx'

describe('JoinScreen', () => {
  it('counts down on parchment and lists who is in the round', () => {
    const html = renderWithState(<JoinScreen />, readyState({ round: round({ status: 'forming' }) }))
    expect(html).toContain('class="wood-paper wood-dog scan-card"')
    expect(html).toContain('role="timer"')
    expect(html).toContain('In this round (1/5)')
    expect(html).toContain('>you</span>')
    expect(html).toContain('Leave')
  })
})

describe('ScanScreen', () => {
  it('explains a refused scan on a note, with the ways on', () => {
    const scan = { code: 'c', result: scanResult({ outcome: 'holder', round: null }) }
    const html = renderWithState(<ScanScreen />, readyState({ scan }))
    expect(html).toContain('class="wood-paper wood-dog scan-card"')
    expect(html).toContain('This flag is already yours')
    expect(html).toContain('Scan a rune stone')
    expect(html).toContain('>OK<')
  })
})
