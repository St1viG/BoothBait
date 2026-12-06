import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { screenState } from './effects.ts'
import type { SpriteSheet } from './sprites.ts'

/** The sheets the app ships, so that a re-cut attack which no longer fits its effects fails here. */
const shipped = (boss: string) =>
  (JSON.parse(readFileSync(new URL(`../../../public/assets/sprites/bosses/${boss}/sheet.json`, import.meta.url), 'utf8')) as SpriteSheet).animations

const wizard = shipped('webstorm')
const cobra = shipped('pycharm')
const at = (boss: string, attack: string, ms: number) => screenState(boss, attack, boss === 'webstorm' ? wizard : cobra, ms)
const frameMs = (fps: number, frame: number) => (frame * 1000) / fps + 1

describe("the wizard's lightning", () => {
  const fps = wizard.attack!.fps

  it('darkens the cave, then strikes with a white screen and a shake', () => {
    expect(at('webstorm', 'attack', 0)).toMatchObject({ dim: 0, flash: 0, x: 0 })
    expect(at('webstorm', 'attack', frameMs(fps, 8))).toMatchObject({ dim: 0.38, flash: 0 })
    const strike = at('webstorm', 'attack', frameMs(fps, 10))!
    expect(strike).toMatchObject({ dim: 0, flash: 1 })
    expect(Math.abs(strike.x)).toBeGreaterThan(0)
  })

  it('is over when the attack is', () => {
    expect(at('webstorm', 'attack', frameMs(fps, wizard.attack!.frames))).toBeNull()
  })
})

describe("the cobra's attacks", () => {
  it.each([
    ['attack', 'bitefx', 7],
    ['special', 'spitfx', 10],
  ])('%s lays %s over the screen from its frame %i', (attack, overlay, from) => {
    const fps = cobra[attack]!.fps
    const start = (from * 1000) / fps
    expect(at('pycharm', attack, start - 5)?.overlay).toBeNull()
    expect(at('pycharm', attack, start + 5)?.overlay).toEqual({ animation: overlay, frame: 0 })
    const end = start + (cobra[overlay]!.frames * 1000) / cobra[overlay]!.fps
    // The overlay outlasts the boss's own movement.
    expect(end).toBeGreaterThan((cobra[attack]!.frames * 1000) / fps)
    expect(at('pycharm', attack, end - 5)?.overlay?.frame).toBe(cobra[overlay]!.frames - 1)
    expect(at('pycharm', attack, end + 5)).toBeNull()
  })
})

describe('other attacks', () => {
  it('leave the screen alone', () => {
    expect(at('webstorm', 'hurt', 100)).toBeNull()
    expect(screenState('clion', 'attack', wizard, 100)).toBeNull()
    expect(screenState('pycharm', 'attack', {}, 100)).toBeNull()
  })
})
