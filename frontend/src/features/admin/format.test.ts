import { describe, expect, it } from 'vitest'
import { formatDuration } from './format.ts'

describe('formatDuration', () => {
  it('shows hours and minutes', () => {
    expect(formatDuration(59_999)).toBe('0 min')
    expect(formatDuration(35 * 60_000)).toBe('35 min')
    expect(formatDuration(2 * 3600_000)).toBe('2 h')
    expect(formatDuration(95 * 60_000)).toBe('1 h 35 min')
    expect(formatDuration(-5)).toBe('0 min')
  })
})
