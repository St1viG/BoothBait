import { describe, expect, it } from 'vitest'
import { fightResult } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import type { FightResult } from '../../types/index.ts'
import { describeResult } from './describeResult.ts'
import { ResultScreen } from './ResultScreen.tsx'

const describe_ = (overrides: Partial<FightResult>) => describeResult(fightResult(overrides), 'Main hall')
const text = (overrides: Partial<FightResult>) => {
  const message = describe_(overrides)
  return `${message.title} ${message.lines.join(' ')}`
}

describe('describeResult', () => {
  it('celebrates a capture with the time, and names the holder it beat', () => {
    const message = describe_({ holderName: 'Marko', holderTimeMs: 55_000 })
    expect(message).toMatchObject({ title: 'Flag captured!', tone: 'win', effect: 'capture' })
    expect(message.lines.join(' ')).toContain('42.0 s')
    expect(message.lines.join(' ')).toContain('Marko')
  })

  it('explains a win that was too slow for the holder, with both times', () => {
    const message = describe_({ capture: 'too_slow', holderName: 'Ana', holderTimeMs: 30_000, pointsDelta: 0 })
    expect(message.title).toBe('Boss beaten, but not fast enough')
    expect(message.tone).toBe('neutral')
    const words = message.lines.join(' ')
    expect(words).toContain('Ana')
    expect(words).toContain('30.0 s')
    expect(words).toContain('42.0 s')
    expect(words).toContain('no points')
  })

  it('says a spot without a flag has nothing to capture', () => {
    expect(text({ capture: 'no_flag' })).toContain('no flag')
  })

  it('tells a player the boss killed them, with an effect', () => {
    expect(describe_({ outcome: 'died', capture: null, timeMs: null, pointsDelta: -50 })).toMatchObject({
      title: 'The boss got you',
      tone: 'lose',
      effect: 'death',
    })
  })

  it('speaks of a wait after a death only when a cooldown started', () => {
    expect(text({ outcome: 'died', capture: null, timeMs: null, cooldownEndsAt: 1_000 })).toContain('for a while')
    expect(text({ outcome: 'died', capture: null, timeMs: null, cooldownEndsAt: null })).not.toContain('for a while')
  })

  it('tells a leaver what leaving cost', () => {
    expect(text({ outcome: 'left', capture: null, timeMs: null, pointsDelta: -50 })).toContain('same points as losing')
    expect(text({ outcome: 'left', capture: null, timeMs: null, pointsDelta: 0 })).toContain('cost nothing')
  })

  it('names who beat a player in a group fight, and that nothing was lost', () => {
    const words = text({ outcome: 'beaten', capture: null, timeMs: null, winnerName: 'Ben', pointsDelta: 0 })
    expect(words).toContain('Ben was faster')
    expect(words).toContain('none to gain or lose')
    expect(text({ outcome: 'beaten', capture: null, timeMs: null, winnerName: null, pointsDelta: 0 })).toContain('Someone else won')
  })

  it('says why a fight was cancelled and that nothing changed', () => {
    const words = text({ outcome: 'cancelled', capture: null, timeMs: null, cancelReason: 'pause', pointsDelta: 0, cooldownEndsAt: null })
    expect(words).toContain('paused')
    expect(words).toContain('no points lost or gained')
  })

  it('has words for every way a fight can end', () => {
    for (const outcome of ['won', 'died', 'left', 'beaten', 'cancelled'] as const) {
      expect(describe_({ outcome }).title.length, outcome).toBeGreaterThan(0)
    }
  })
})

describe('ResultScreen', () => {
  it('shows the points, the score and the cooldown', () => {
    const html = renderWithState(<ResultScreen />, readyState({ result: fightResult({ pointsDelta: 100, score: 250 }) }))
    expect(html).toContain('Flag captured!')
    expect(html).toContain('+100')
    expect(html).toContain('250')
    expect(html).toContain('Fight here again in')
    expect(html).toContain('Continue')
  })

  it('shows a loss in the loss colour, and no cooldown when none started', () => {
    const lost = fightResult({ outcome: 'died', capture: null, timeMs: null, pointsDelta: -50, score: -50, cooldownEndsAt: null })
    const html = renderWithState(<ResultScreen />, readyState({ result: lost }))
    expect(html).toContain('app-points--loss')
    expect(html).toContain('−50')
    expect(html).not.toContain('Fight here again in')
  })

  it('draws nothing without a result', () => {
    expect(renderWithState(<ResultScreen />, readyState())).toBe('')
  })
})
