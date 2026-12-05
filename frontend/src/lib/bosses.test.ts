import { describe, expect, it } from 'vitest'
import { bossName, PLAYER_COLORS, playerColor } from './bosses.ts'

describe('bossName', () => {
  it('names every boss id of the contract', () => {
    expect(bossName('clion')).toBe('CLion')
    expect(bossName('rustrover')).toBe('RustRover')
    expect(bossName('pycharm')).toBe('PyCharm')
    expect(bossName('webstorm')).toBe('WebStorm')
    // The contract id has a hyphen; screen readers read "Intellij-idea" aloud if it falls through.
    expect(bossName('intellij-idea')).toBe('IntelliJ IDEA')
  })

  it('shows an unknown id as it is, capitalised', () => {
    expect(bossName('goland')).toBe('Goland')
  })
})

describe('playerColor', () => {
  it('walks through the colours and wraps around, also for a missing fighter', () => {
    expect(playerColor(0)).toBe(PLAYER_COLORS[0])
    expect(playerColor(PLAYER_COLORS.length)).toBe(PLAYER_COLORS[0])
    expect(playerColor(-1)).toBe(PLAYER_COLORS[PLAYER_COLORS.length - 1])
  })
})
