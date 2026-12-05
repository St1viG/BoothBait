import { describe, expect, it } from 'vitest'
import { EFFECT_NAMES, parseEffectsFile } from './effects.ts'

const effect = {
  count: 3,
  textures: ['square'],
  colors: ['#ffffff'],
  lifetimeMs: [500, 1000],
  speed: [0, 200],
  angleDeg: [0, 360],
  size: [4, 8],
  spinDeg: [-90, 90],
  gravity: -10,
}

const file = (change: object = {}) => ({
  textures: { square: 'textures/square.svg' },
  effects: { ...Object.fromEntries(EFFECT_NAMES.map((name) => [name, effect])), ...change },
})

describe('parseEffectsFile', () => {
  it('accepts a complete file', () => {
    expect(parseEffectsFile(file())).toEqual(file())
  })

  it.each([
    ['something that is not an object', null, 'the file must be an object'],
    ['missing textures', { effects: {} }, 'textures must be an object'],
    ['an empty texture path', { textures: { square: '' }, effects: {} }, 'textures.square must be a file path'],
    ['a missing effect', { textures: {}, effects: {} }, 'effects.hit must be defined'],
  ])('rejects %s', (_, data, message) => {
    expect(() => parseEffectsFile(data)).toThrow(message)
  })

  it.each([
    ['no particles', { count: 0 }, 'count must be a positive whole number'],
    ['a fraction of a particle', { count: 1.5 }, 'count must be a positive whole number'],
    ['an unknown texture', { textures: ['star'] }, 'textures must be a list of known texture names'],
    ['a texture name inherited from Object', { textures: ['toString'] }, 'textures must be a list of known'],
    ['no colours', { colors: [] }, 'colors must be a list of #rrggbb colours'],
    ['a named colour', { colors: ['red'] }, 'colors must be a list of #rrggbb colours'],
    ['a backwards range', { speed: [5, 1] }, 'speed must be a [min, max] pair'],
    ['a range with one end', { size: [4] }, 'size must be a [min, max] pair'],
    ['a lifetime of zero', { lifetimeMs: [0, 10] }, 'lifetimeMs must be at least 1'],
    ['a negative speed', { speed: [-5, 1] }, 'speed must be at least 0'],
    ['a missing field', { spinDeg: undefined }, 'spinDeg must be a [min, max] pair'],
    ['gravity as text', { gravity: '9' }, 'gravity must be a number'],
  ])('rejects %s and names the field', (_, change, message) => {
    expect(() => parseEffectsFile(file({ crit: { ...effect, ...change } }))).toThrow(`effects.crit.${message}`)
  })
})
