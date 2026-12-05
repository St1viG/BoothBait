import { describe, expect, it } from 'vitest'
import { bossName, playerColor } from './bosses.ts'
import { formatClock, formatFightTime, formatPoints } from './format.ts'

describe('formatClock', () => {
  it('counts whole seconds, rounding a started second up', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(1)).toBe('0:01')
    expect(formatClock(14_001)).toBe('0:15')
    expect(formatClock(15_000)).toBe('0:15')
    expect(formatClock(900_000)).toBe('15:00')
  })

  it('adds hours from an hour up, and never goes negative', () => {
    expect(formatClock(3_600_000)).toBe('1:00:00')
    expect(formatClock(7_265_000)).toBe('2:01:05')
    expect(formatClock(-5)).toBe('0:00')
  })
})

describe('other formats', () => {
  it('shows fight time to a tenth of a second', () => {
    expect(formatFightTime(42_340)).toBe('42.3 s')
  })

  it('signs points', () => {
    expect(formatPoints(100)).toBe('+100')
    expect(formatPoints(-50)).toBe('−50')
    expect(formatPoints(0)).toBe('0')
  })

  it('names bosses, and survives an unknown one', () => {
    expect(bossName('intellij')).toBe('IntelliJ IDEA')
    expect(bossName('goland')).toBe('Goland')
  })

  it('wraps the player colours around', () => {
    expect(playerColor(0)).toBe('red')
    expect(playerColor(4)).toBe('purple')
    expect(playerColor(5)).toBe('red')
    expect(playerColor(-1)).toBe('purple')
  })
})
