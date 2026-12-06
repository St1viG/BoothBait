import { describe, expect, it } from 'vitest'
import { bossFlashesItself, bossHurt, bossIconUrl, bossName, bossTitle } from './bosses.ts'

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
  it('calls a boss with a character by that name, and the others by their product', () => {
    expect(bossTitle('webstorm')).toBe('Storm Wizard')
    expect(bossTitle('intellij-idea')).toBe('Twin Dragons')
    expect(bossTitle('clion')).toBe('CLion')
  })
})

describe('bossHurt', () => {
  const lion = { idle: {}, attack: {}, hurt: {}, death: {}, special: {}, hurtleft: {}, hurtright: {} }
  const hits = Array.from({ length: 300 }, (_, seq) => bossHurt(lion, `round-1:${seq}`))

  it('uses every hit reaction of a boss, each often enough, and nothing else', () => {
    expect([...new Set(hits)].sort()).toEqual(['hurt', 'hurtleft', 'hurtright'])
    for (const name of ['hurt', 'hurtleft', 'hurtright']) expect(hits.filter((hit) => hit === name).length).toBeGreaterThan(60)
  })

  it('does not simply take turns', () => {
    const steps = new Set(hits.slice(1).map((hit, i) => `${hits[i]} ${hit}`))
    expect(steps.size).toBe(9)
  })

  it('picks the same reaction for the same hit', () => {
    expect(bossHurt(lion, 'round-1:7')).toBe(bossHurt(lion, 'round-1:7'))
  })

  it('is plain hurt for a boss with one reaction, also before its sheet has loaded', () => {
    expect(bossHurt({ idle: {}, hurt: {} }, 'round-1:2')).toBe('hurt')
    expect(bossHurt(undefined, 'round-1:2')).toBe('hurt')
  })
})

describe('bossFlashesItself', () => {
  it('is true only for art that brings its own hit flash', () => {
    expect(bossFlashesItself('clion')).toBe(true)
    expect(bossFlashesItself('pycharm')).toBe(true)
    expect(bossFlashesItself('webstorm')).toBe(true)
    expect(bossFlashesItself('rustrover')).toBe(false)
  })
})

describe('bossIconUrl', () => {
  it('points at the head, or at the silhouette', () => {
    expect(bossIconUrl('clion')).toBe('/assets/sprites/bosses/clion/icon.png')
    expect(bossIconUrl('intellij-idea', true)).toBe('/assets/sprites/bosses/intellij-idea/icon-dark.png')
  })
})
