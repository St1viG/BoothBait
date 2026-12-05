/** The effects the game plays. effects.json must define each of them. */
export const EFFECT_NAMES = ['hit', 'crit', 'stack', 'damage', 'death', 'capture'] as const

export type EffectName = (typeof EFFECT_NAMES)[number]

export type Range = [min: number, max: number]

/** One burst. The fields are explained in public/assets/particles/README.md. */
export interface ParticleEffect {
  count: number
  textures: string[]
  colors: string[]
  lifetimeMs: Range
  speed: Range
  angleDeg: Range
  size: Range
  spinDeg: Range
  gravity: number
}

export interface EffectsFile {
  /** Texture name to file path, relative to the particles folder. */
  textures: Record<string, string>
  effects: Record<EffectName, ParticleEffect>
}

function check(condition: boolean, path: string, expected: string): asserts condition {
  if (!condition) throw new Error(`effects.json: ${path} must be ${expected}`)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function checkRange(value: unknown, path: string, lowest = -Infinity) {
  check(
    Array.isArray(value) && value.length === 2 && value.every(isNumber) && value[0] <= value[1],
    path,
    'a [min, max] pair',
  )
  check(value[0] >= lowest, path, `at least ${lowest}`)
}

function checkList(value: unknown, path: string, valid: (item: string) => boolean, expected: string) {
  check(
    Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && valid(item)),
    path,
    `a list of ${expected}`,
  )
}

/** Checks a loaded effects file, so a typo fails with its location rather than as invisible particles. */
export function parseEffectsFile(data: unknown): EffectsFile {
  check(isObject(data), 'the file', 'an object')
  const { textures, effects } = data
  check(isObject(textures), 'textures', 'an object')
  for (const [name, path] of Object.entries(textures)) {
    check(typeof path === 'string' && path !== '', `textures.${name}`, 'a file path')
  }
  check(isObject(effects), 'effects', 'an object')
  for (const name of EFFECT_NAMES) check(name in effects, `effects.${name}`, 'defined')

  for (const [name, effect] of Object.entries(effects)) {
    const path = `effects.${name}`
    check(isObject(effect), path, 'an object')
    check(Number.isInteger(effect.count) && (effect.count as number) > 0, `${path}.count`, 'a positive whole number')
    checkList(effect.textures, `${path}.textures`, (item) => Object.hasOwn(textures, item), 'known texture names')
    checkList(effect.colors, `${path}.colors`, (item) => /^#[0-9a-f]{6}$/i.test(item), '#rrggbb colours')
    checkRange(effect.lifetimeMs, `${path}.lifetimeMs`, 1)
    checkRange(effect.speed, `${path}.speed`, 0)
    checkRange(effect.angleDeg, `${path}.angleDeg`)
    checkRange(effect.size, `${path}.size`, 1)
    checkRange(effect.spinDeg, `${path}.spinDeg`)
    check(isNumber(effect.gravity), `${path}.gravity`, 'a number')
  }

  return data as unknown as EffectsFile
}
