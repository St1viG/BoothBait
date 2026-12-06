import { describe, expect, it } from 'vitest'
import { bossName } from './bosses.ts'
import { lineFor, speakers, taunts, tauntFor, VOICED_BOSSES, type TauntKind } from './taunts.ts'

const KINDS: TauntKind[] = ['start', 'miss', 'playerLow', 'bossLow']

describe('the bosses lines', () => {
  it('give each playable boss a voice of its own', () => {
    expect([...VOICED_BOSSES].sort()).toEqual(['clion', 'intellij-idea', 'pycharm', 'webstorm'])
  })

  it.each(VOICED_BOSSES)('%s has enough lines for every moment, none repeated, none too long', (boss) => {
    const all: string[] = []
    for (const kind of KINDS) {
      const lines = taunts(boss, kind)
      expect(lines.length, `${boss} ${kind}`).toBeGreaterThanOrEqual(kind === 'miss' ? 6 : 4)
      for (const line of lines) {
        // The medium bubble holds this much; a longer line would shrink the type or spill.
        expect(line.length, line).toBeLessThanOrEqual(80)
        expect(line.trim(), line).toBe(line)
      }
      all.push(...lines)
    }
    expect(new Set(all).size).toBe(all.length)
  })

  it('have a plain set for a boss without a voice, so that no fight is silent', () => {
    for (const kind of KINDS) expect(taunts('rustrover', kind).length).toBeGreaterThan(0)
  })

  it('speak in the language of their product', () => {
    const said = (boss: string) => KINDS.flatMap((kind) => taunts(boss, kind)).join(' ')
    expect(said('clion')).toMatch(/pointer|segfault|C\+\+/i)
    expect(said('pycharm')).toMatch(/Python|import|IndentationError/)
    expect(said('webstorm')).toMatch(/undefined|NaN|npm/)
    expect(said('intellij-idea')).toMatch(/NullPointerException|refactor|Alt\+Enter/)
    expect(bossName('clion')).toBe('CLion')
  })
})

describe('tauntFor', () => {
  it('picks the same line for the same moment, and uses all of them over many', () => {
    expect(tauntFor('clion', 'miss', 'round-1:4')).toBe(tauntFor('clion', 'miss', 'round-1:4'))
    const seen = new Set(Array.from({ length: 200 }, (_, seq) => tauntFor('clion', 'miss', `round-1:${seq}`)))
    expect(seen.size).toBe(taunts('clion', 'miss').length)
  })
})

describe('lineFor with a speaker', () => {
  it('falls back to any line for a boss that has none from that side', () => {
    expect(lineFor('clion', 'miss', 'r:1', 'left')).toEqual(lineFor('clion', 'miss', 'r:1'))
  })
})

describe('the twin dragons', () => {
  it('both speak at every moment, the fire dragon on the left and the storm dragon on the right', () => {
    for (const kind of KINDS) {
      const sides = new Set(speakers('intellij-idea', kind))
      expect([...sides].sort(), kind).toEqual(['left', 'right'])
    }
  })

  it('give a line its speaker, and the same one for the same moment', () => {
    for (let seq = 0; seq < 50; seq++) {
      const line = lineFor('intellij-idea', 'miss', `r1:${seq}`)
      expect(line).toEqual(lineFor('intellij-idea', 'miss', `r1:${seq}`))
      expect(line.side).toBeDefined()
    }
    const seen = new Set(Array.from({ length: 100 }, (_, seq) => lineFor('intellij-idea', 'miss', `r1:${seq}`).side))
    expect(seen.size).toBe(2)
  })

  it('let the dragon that is asked to speak do so, for every line of a moment', () => {
    for (const kind of KINDS) {
      for (let seq = 0; seq < 30; seq++) {
        expect(lineFor('intellij-idea', kind, `r:${seq}`, 'left').side).toBe('left')
        expect(lineFor('intellij-idea', kind, `r:${seq}`, 'right').side).toBe('right')
      }
    }
  })

  it('leave the single headed bosses without a side', () => {
    for (const boss of ['clion', 'pycharm', 'webstorm']) {
      for (const kind of KINDS) expect(speakers(boss, kind).every((side) => side === null), boss).toBe(true)
    }
  })
})
