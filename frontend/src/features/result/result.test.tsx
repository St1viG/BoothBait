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
    expect(message.lines).toEqual(['PyCharm has fallen', 'Flag taken from Marko. Yours until someone steals it.'])
  })

  it('names the spot of a flag that nobody held', () => {
    expect(describe_({}).lines[1]).toBe('The flag at Main hall is captured. Yours until someone steals it.')
  })

  it('calls a boss with a character name by it', () => {
    expect(describe_({ bossId: 'webstorm' }).lines[0]).toBe('The Storm Wizard has fallen')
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

  it('says which boss wore the player down, by its character name when it has one', () => {
    expect(describe_({ outcome: 'died', capture: null, timeMs: null }).lines[0]).toBe('PyCharm wore you down')
    expect(describe_({ outcome: 'died', capture: null, timeMs: null, bossId: 'intellij-idea' }).lines[0]).toBe('The Twin Dragons wore you down')
  })

  it('speaks of a wait after a death only when a cooldown started', () => {
    expect(text({ outcome: 'died', capture: null, timeMs: null, cooldownEndsAt: 1_000 })).toContain('for a while')
    expect(text({ outcome: 'died', capture: null, timeMs: null, cooldownEndsAt: null })).not.toContain('for a while')
  })

  it('tells a leaver what leaving cost', () => {
    expect(text({ outcome: 'left', capture: null, timeMs: null, pointsDelta: -50 })).toContain('same points as losing')
    expect(text({ outcome: 'left', capture: null, timeMs: null, pointsDelta: 0 })).toContain('nothing was taken from you')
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
  it('gives a captured flag its own page, with the fight numbers and where to go next', () => {
    const result = fightResult({ pointsDelta: 100, score: 250, holderName: 'Marko', holderTimeMs: 55_000 })
    const html = renderWithState(<ResultScreen />, readyState({ result }))
    for (const words of ['Dungeon cleared', 'Flag captured!', 'Flag taken from Marko.', '42.0 s', '55.0 s', '+100', '250', 'Fight here again in', 'Leaderboard', 'To the hub']) {
      expect(html).toContain(words)
    }
    expect(html).toContain('/assets/backgrounds/victory.gif')
    expect(html).not.toContain('Continue')
  })

  it('leaves out a time to beat when nobody held the flag', () => {
    const html = renderWithState(<ResultScreen />, readyState({ result: fightResult() }))
    expect(html).not.toContain('Time to beat')
  })

  it('keeps the plain result for a win that did not capture', () => {
    const slow = fightResult({ capture: 'too_slow', holderName: 'Ana', holderTimeMs: 30_000, pointsDelta: 0 })
    const html = renderWithState(<ResultScreen />, readyState({ result: slow }))
    expect(html).toContain('Continue')
    expect(html).not.toContain('Dungeon cleared')
  })

  it('gives a player the boss killed a page of their own: the boss, no hearts, the cost and where to go next', () => {
    const died = fightResult({ outcome: 'died', capture: null, timeMs: null, bossId: 'webstorm', pointsDelta: -50, score: 170 })
    const html = renderWithState(<ResultScreen />, readyState({ result: died }))
    for (const words of ['Dungeon failed', 'The boss got you', 'The Storm Wizard wore you down', 'No hearts left', 'Points lost', '−50', '170', 'Fight here again in', 'Leaderboard', 'To the hub']) {
      expect(html).toContain(words)
    }
    expect(html).toContain('data-tone="defeat"')
    expect(html).toContain('/assets/backgrounds/cave.gif')
    expect(html).not.toContain('Continue')
  })

  it('shows no countdown after a death without a cooldown', () => {
    const lost = fightResult({ outcome: 'died', capture: null, timeMs: null, pointsDelta: -50, cooldownEndsAt: null })
    expect(renderWithState(<ResultScreen />, readyState({ result: lost }))).not.toContain('Fight here again in')
  })

  it('shows a loss in the loss colour, and no cooldown when none started', () => {
    const lost = fightResult({ outcome: 'left', capture: null, timeMs: null, pointsDelta: -50, score: -50, cooldownEndsAt: null })
    const html = renderWithState(<ResultScreen />, readyState({ result: lost }))
    expect(html).toContain('app-points--loss')
    expect(html).toContain('−50')
    expect(html).not.toContain('Fight here again in')
  })

  it('draws nothing without a result', () => {
    expect(renderWithState(<ResultScreen />, readyState())).toBe('')
  })
})
