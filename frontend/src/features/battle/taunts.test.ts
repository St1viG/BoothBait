import { describe, expect, it } from 'vitest'
import type { AnswerResult } from '../../types/index.ts'
import { bubbleFor } from './bubble.ts'
import { attackSide } from './sprites.ts'
import { spitCue, spits, tauntCue } from './taunts.ts'
import { lineFor } from '../../lib/taunts.ts'

function answer(over: Partial<AnswerResult> & { health?: number; bossHealth?: number } = {}): AnswerResult {
  const { health = 100, bossHealth = 100, ...rest } = over
  return {
    roundId: 'r1',
    playerId: 'p1',
    seq: 2,
    outcome: 'correct',
    choice: 0,
    correctChoice: null,
    bossDamage: 10,
    playerDamage: 0,
    crit: false,
    fighter: { playerId: 'p1', username: 'ana', status: 'fighting', health, maxHealth: 100, bossHealth, bossMaxHealth: 100, stacks: 0, timeMs: null },
    ...rest,
  }
}

describe('tauntCue', () => {
  it('greets while the first question is open, and says nothing before that', () => {
    expect(tauntCue('r1', true, null)).toEqual({ key: 'r1:start', kind: 'start' })
    expect(tauntCue('r1', false, null)).toBeNull()
  })

  it('ignores an answer of another round', () => {
    expect(tauntCue('r1', true, answer({ roundId: 'r0', outcome: 'wrong' }))).toEqual({ key: 'r1:start', kind: 'start' })
  })

  it('mocks a wrong or missed answer, and a new one for each', () => {
    expect(tauntCue('r1', false, answer({ outcome: 'wrong', playerDamage: 20, health: 80 }))).toEqual({ key: 'r1:2', kind: 'miss' })
    expect(tauntCue('r1', false, answer({ outcome: 'missed', seq: 3, health: 60 }))).toEqual({ key: 'r1:3', kind: 'miss' })
  })

  it('threatens a player on their last heart, but not one who has just died', () => {
    expect(tauntCue('r1', false, answer({ outcome: 'wrong', health: 20 }))?.kind).toBe('playerLow')
    expect(tauntCue('r1', false, answer({ outcome: 'wrong', health: 0 }))?.kind).toBe('miss')
  })

  it('stays quiet at a right answer, except when it brings the boss across a threshold', () => {
    expect(tauntCue('r1', false, answer({ bossHealth: 90 }))).toBeNull()
    expect(tauntCue('r1', false, answer({ bossHealth: 30, bossDamage: 10 }))?.kind).toBe('bossLow')
    // Already below 30%: nothing until it falls below 10%.
    expect(tauntCue('r1', false, answer({ bossHealth: 20, bossDamage: 10 }))).toBeNull()
    expect(tauntCue('r1', false, answer({ bossHealth: 10, bossDamage: 10 }))?.kind).toBe('bossLow')
    // A boss that has just died has nothing more to say.
    expect(tauntCue('r1', false, answer({ bossHealth: 0, bossDamage: 10 }))).toBeNull()
  })
})

describe('bubbleFor', () => {
  it('stands on the speakers side, its tail pointing in at the boss', () => {
    expect(bubbleFor('miss', 'Missed it!', 'k', 'left').src).toContain('bottom-right')
    expect(bubbleFor('miss', 'Missed it!', 'k', 'right').src).toContain('bottom-left')
    expect(bubbleFor('miss', 'Missed it!', 'k', 'right').side).toBe('right')
  })

  it('takes the smallest bubble that holds the words, tail towards the boss', () => {
    const short = bubbleFor('miss', 'Missed it!', 'r1:2')
    const long = bubbleFor('miss', 'Wrong! Our AbstractSingletonProxyFactoryBean disapproves.', 'r1:2')
    expect(short.src).toMatch(/bubble-speech-S-bottom-(left|right)\.png$/)
    expect(long.width).toBeGreaterThan(short.width)
    expect(short.side === 'left' ? short.src.endsWith('bottom-right.png') : short.src.endsWith('bottom-left.png')).toBe(true)
  })

  it('has a style for each mood, and stays longer for longer words', () => {
    expect(bubbleFor('bossLow', 'Impossible!', 'k').src).toContain('bubble-shout-')
    expect(bubbleFor('playerLow', 'Careful now!', 'k').src).toContain('bubble-cloud-')
    expect(bubbleFor('start', 'Hi', 'k').ms).toBeLessThan(bubbleFor('start', 'Hi, a much longer line of words', 'k').ms)
  })
})

describe('attackSide', () => {
  it('is the fire dragon on the left and the special attack on the right', () => {
    expect(attackSide('attack')).toBe('left')
    expect(attackSide('special')).toBe('right')
  })
})

describe('the cobra spit', () => {
  const miss = { key: 'r1:2', kind: 'miss' } as const

  it('is only the cobra special attack', () => {
    expect(spits('pycharm', 'special')).toBe(true)
    expect(spits('pycharm', 'attack')).toBe(false)
    expect(spits('clion', 'special')).toBe(false)
  })

  it('shouts HAWK TUAH in place of the miss line, in a shout bubble', () => {
    const cue = spitCue(miss, 'pycharm', 'special')
    expect(cue).toEqual({ key: 'r1:2', kind: 'spit' })
    expect(lineFor('pycharm', 'spit', 'r1:2').text).toBe('HAWK TUAH!')
    expect(bubbleFor('spit', 'HAWK TUAH!', 'r1:2').src).toContain('bubble-shout-')
    expect(spitCue({ key: 'r1:2', kind: 'playerLow' }, 'pycharm', 'special')?.kind).toBe('spit')
  })

  it('leaves every other cue and attack alone', () => {
    expect(spitCue(miss, 'pycharm', 'attack')).toBe(miss)
    expect(spitCue(miss, 'webstorm', 'special')).toBe(miss)
    expect(spitCue(null, 'pycharm', 'special')).toBeNull()
  })
})
