import { describe, expect, it } from 'vitest'
import type { Round } from '../../types'
import { fightClock, formatElapsed, resultText, spriteScale } from './fight.ts'

const T0 = 1_765_000_000_000

const round: Round = {
  id: 'r',
  poiId: 'p',
  bossId: 'clion',
  status: 'running',
  createdAt: T0 - 15_000,
  startsAt: T0,
  endedAt: null,
  endReason: null,
  cancelReason: null,
  maxFighters: 5,
  fighters: [
    { playerId: 'a', username: 'ana', status: 'fighting', health: 100, maxHealth: 100, bossHealth: 10, bossMaxHealth: 130, stacks: 2, timeMs: null },
  ],
}

describe('fight helpers', () => {
  it('counts the join window down and the fight up', () => {
    expect(fightClock({ ...round, status: 'forming' }, T0 - 4200)).toBe('Starts in 5 s')
    expect(fightClock(round, T0 + 65_900)).toBe('1:05')
    expect(fightClock({ ...round, status: 'ended', endedAt: T0 + 30_000 }, T0 + 99_000)).toBe('0:30')
    expect(formatElapsed(-1)).toBe('0:00')
  })

  it('says who won and how fast', () => {
    const won = { ...round, status: 'ended' as const, fighters: [{ ...round.fighters[0], status: 'won' as const, timeMs: 21_400 }] }
    expect(resultText(won)).toBe('ana killed the boss in 21.4 s!')
    expect(resultText({ ...round, status: 'ended', endReason: 'no_survivors' })).toBe('The boss won this time.')
    expect(resultText({ ...round, status: 'ended', endReason: 'cancelled' })).toBe('The fight was called off.')
  })
})

describe('spriteScale', () => {
  it('grows the boss with the screen, in quarter steps', () => {
    expect(spriteScale(1920)).toBe(1)
    expect(spriteScale(1280)).toBe(0.75)
    expect(spriteScale(3840)).toBe(2)
    expect(spriteScale(320)).toBe(0.5)
    expect(spriteScale(7680)).toBe(2)
  })
})
