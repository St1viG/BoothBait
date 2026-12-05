import { describe, expect, it } from 'vitest'
import { bossName, bossTitle } from './bosses.ts'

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

describe('bossTitle', () => {
  it('calls the WebStorm boss by its character name, and the others by their product', () => {
    expect(bossTitle('webstorm')).toBe('Storm Wizard')
    expect(bossTitle('clion')).toBe('CLion')
    expect(bossTitle('intellij-idea')).toBe('IntelliJ IDEA')
  })
})
