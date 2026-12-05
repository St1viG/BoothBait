import { describe, expect, it } from 'vitest'
import { CONFIG_FIELDS, configProblems, fromLocalInput, readField, toLocalInput, writeField } from './configFields.ts'
import { DEFAULT_CONFIG } from './mockAdmin.ts'

const field = (key: string) => CONFIG_FIELDS.find((f) => f.key === key)!

describe('config fields', () => {
  it('cover every number setting of the contract', () => {
    for (const section of ['rounds', 'combat', 'scoring'] as const) {
      const numbers = Object.entries(DEFAULT_CONFIG[section])
        .filter(([, v]) => typeof v === 'number')
        .map(([k]) => k)
      const described = CONFIG_FIELDS.filter((f) => f.section === section).map((f) => f.key)
      expect(described.sort()).toEqual(numbers.sort())
    }
  })

  it('read and write in the unit of the field', () => {
    expect(readField(DEFAULT_CONFIG, field('joinWindowMs'))).toBe(15)
    expect(readField(DEFAULT_CONFIG, field('cooldownMs'))).toBe(15)
    expect(readField(DEFAULT_CONFIG, field('flagResetIntervalMs'))).toBe(2)
    const changed = writeField(DEFAULT_CONFIG, field('cooldownMs'), 2.5)
    expect(changed.rounds.cooldownMs).toBe(150_000)
    expect(changed.rounds.joinWindowMs).toBe(15_000)
    expect(DEFAULT_CONFIG.rounds.cooldownMs).toBe(900_000)
  })
})

describe('configProblems', () => {
  it('finds nothing wrong with the defaults', () => {
    expect(configProblems(DEFAULT_CONFIG)).toEqual([])
  })

  it('catches values below their minimum and empty numbers', () => {
    const config = writeField(writeField(DEFAULT_CONFIG, field('playerHealth'), 0), field('bossHealth'), NaN)
    expect(configProblems(config)).toEqual(['Player health: at least 1', 'Boss health: enter a number'])
  })

  it('checks crits, boss health, the passive floor, peace windows and prizes', () => {
    const problems = configProblems({
      ...DEFAULT_CONFIG,
      combat: {
        ...DEFAULT_CONFIG.combat,
        critTiers: [
          { minStacks: 3, damage: 15 },
          { minStacks: 3, damage: 20 },
        ],
        bossHealthByBoss: { clion: 0 },
      },
      scoring: { ...DEFAULT_CONFIG.scoring, passiveFloorPointsPerMinute: 99 },
      schedule: { gameEndAt: null, peaceWindows: [{ startAt: 10, endAt: 5 }] },
      prizes: [
        { place: 1, name: 'Hoodie' },
        { place: 1, name: '' },
      ],
    })
    expect(problems).toEqual([
      'Lowest rate per minute: not above what a held flag earns at first',
      'Crit 2: needs more stacks than crit 1',
      'Health of clion: at least 1',
      'Time of peace 1: must end after it starts',
      'Prizes: each place only once',
      'Prize for place 1: give it a name',
    ])
  })
})

describe('datetime-local values', () => {
  it('round-trip to the minute', () => {
    const ms = new Date(2026, 11, 5, 18, 30).getTime()
    expect(toLocalInput(ms)).toBe('2026-12-05T18:30')
    expect(fromLocalInput('2026-12-05T18:30')).toBe(ms)
    expect(fromLocalInput('')).toBeNull()
    expect(fromLocalInput('nonsense')).toBeNull()
  })
})
