import { describe, expect, it } from 'vitest'
import type { Game } from '../../types'
import { formatClock, gameStatusLine } from './gameStatus.ts'

const T0 = 1_765_000_000_000

const game: Game = {
  status: 'running',
  pauseKind: null,
  resumesAt: null,
  nextPeaceAt: null,
  endsAt: null,
  fightsBlockedAt: null,
  nextFlagResetAt: null,
}

describe('formatClock', () => {
  it('shows hours only when there are some', () => {
    expect(formatClock(59_100)).toBe('1:00')
    expect(formatClock(2 * 3600_000 + 5000)).toBe('2:00:05')
    expect(formatClock(-1)).toBe('0:00')
  })
})

describe('gameStatusLine', () => {
  it('describes each game state', () => {
    expect(gameStatusLine({ ...game, status: 'not_started' }, T0).text).toMatch(/starts soon/)
    expect(gameStatusLine({ ...game, status: 'ended' }, T0).tone).toBe('alert')
    expect(gameStatusLine({ ...game, status: 'paused', pauseKind: 'manual' }, T0).text).toBe('The game is paused')
    expect(gameStatusLine({ ...game, status: 'paused', pauseKind: 'scheduled', resumesAt: T0 + 90_000 }, T0).text).toBe(
      'Time of peace: fights are back in 1:30',
    )
  })

  it('warns about the cutoff before counting down to the flag reset', () => {
    expect(gameStatusLine({ ...game, fightsBlockedAt: T0, nextFlagResetAt: T0 + 1000 }, T0).text).toMatch(/No new fights/)
    expect(gameStatusLine({ ...game, nextFlagResetAt: T0 + 3600_000 }, T0).text).toBe('Flags reset in 1:00:00')
    expect(gameStatusLine(game, T0).text).toBe('Fights are on!')
  })
})
