import { describe, expect, it } from 'vitest'
import { readRepoFile } from '../../../tests/contract-schema.ts'
import { ROOMS } from '../../features/hub/hubMap.ts'
import { MOCK_BOSSES, MOCK_COMBAT, MOCK_POIS, MOCK_ROUNDS, MOCK_SCORING } from './content.ts'
import { MOCK_BOSS_QUESTIONS } from './questions.ts'

/**
 * The mock's settings are the defaults of the Go server. They are checked against
 * `DefaultConfig()` in `backend/internal/model/config.go` and against the table of
 * `docs/API.md`, so that a change on either side fails here.
 */

const mockDefaults = {
  rounds: MOCK_ROUNDS,
  combat: MOCK_COMBAT,
  scoring: MOCK_SCORING,
} as const

const UNITS: Record<string, number> = { Millisecond: 1, Second: 1_000, Minute: 60_000, Hour: 3_600_000 }

/** `DefaultConfig()` of the Go source, read as text: the settings by their JSON path. */
function goDefaults(): Record<string, unknown> {
  const go = readRepoFile('backend/internal/model/config.go')

  // Go field name -> JSON name, and which struct a field belongs to.
  const section: Record<string, string> = { RoundConfig: 'rounds', CombatConfig: 'combat', ScoringConfig: 'scoring' }
  const jsonPath = new Map<string, string>()
  for (const struct of go.matchAll(/^type (\w+) struct \{\n([\s\S]*?)\n\}/gm)) {
    if (!section[struct[1]]) continue
    for (const field of struct[2].matchAll(/^\s*(\w+)\s+[\w[\].*]+\s+`json:"(\w+)"`/gm)) {
      jsonPath.set(field[1], `${section[struct[1]]}.${field[2]}`)
    }
  }

  const body = /func DefaultConfig\(\) Config \{([\s\S]*?)\n\}/.exec(go)?.[1]
  if (!body) throw new Error('DefaultConfig() not found in config.go')

  const values: Record<string, unknown> = {}
  for (const entry of body.matchAll(/^\s*(\w+):\s+(.+?),$/gm)) {
    const path = jsonPath.get(entry[1])
    if (!path) continue
    const duration = /^ToMillis\((\d+) \* time\.(\w+)\)$/.exec(entry[2])
    if (duration) values[path] = Number(duration[1]) * UNITS[duration[2]]
    else if (/^\d+$/.test(entry[2])) values[path] = Number(entry[2])
    else if (entry[2] === 'map[BossID]int{}') values[path] = {}
  }
  const tiers = [...body.matchAll(/\{MinStacks: (\d+), Damage: (\d+)\}/g)].map((tier) => ({
    minStacks: Number(tier[1]),
    damage: Number(tier[2]),
  }))
  values['combat.critTiers'] = tiers
  return values
}

function mockValues(): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const [section, settings] of Object.entries(mockDefaults)) {
    for (const [name, value] of Object.entries(settings)) values[`${section}.${name}`] = value
  }
  return values
}

/** The Settings table of docs/API.md: JSON path -> the JSON text of the default. */
function docDefaults(): Record<string, unknown> {
  const docs = readRepoFile('docs/API.md')
  const table = docs.slice(docs.indexOf('## Settings'))
  const values: Record<string, unknown> = {}
  for (const row of table.matchAll(/^\| `([\w.]+)` \| `(.+)` \|$/gm)) values[row[1]] = JSON.parse(row[2])
  return values
}

describe('the mock settings', () => {
  it('are read from the Go source: found every setting there', () => {
    const go = goDefaults()
    expect(Object.keys(go).length).toBeGreaterThanOrEqual(Object.keys(mockValues()).length)
    expect(go['rounds.joinWindowMs']).toBe(15_000)
    expect(go['rounds.cooldownMs']).toBe(900_000)
    expect(go['combat.critTiers']).toHaveLength(2)
  })

  it('equal DefaultConfig() in backend/internal/model/config.go', () => {
    expect(mockValues()).toEqual(goDefaults())
  })

  it('equal the Settings table of docs/API.md', () => {
    const docs = docDefaults()
    const mine = mockValues()
    for (const [path, value] of Object.entries(mine)) expect(docs[path], path).toEqual(value)
    // And the table has no number the mock lacks.
    const sections = Object.keys(docs).filter((path) => /^(rounds|combat|scoring)\./.test(path))
    expect(sections.sort()).toEqual(Object.keys(mine).sort())
  })

  it('cover every field of the generated config types', () => {
    const types = readRepoFile('frontend/src/types/api.gen.ts')
    for (const [name, type] of [['rounds', 'RoundConfig'], ['combat', 'CombatConfig'], ['scoring', 'ScoringConfig']] as const) {
      const block = new RegExp(`export interface ${type} \\{\\n([\\s\\S]*?)\\n\\}`).exec(types)![1]
      const fields = [...block.matchAll(/^  (\w+): /gm)].map((row) => row[1])
      expect(Object.keys(mockDefaults[name]).sort(), type).toEqual(fields.sort())
    }
  })
})

describe('the mock venue', () => {
  it('has a spot for the boss of every room drawn on the Hub', () => {
    const hosted = new Set(MOCK_POIS.map((poi) => poi.bossId))
    for (const room of ROOMS) expect(hosted, room.boss).toContain(room.boss)
  })

  it('asks each boss only questions of its own pool, with some of every difficulty', () => {
    for (const { id } of MOCK_BOSSES) {
      const pool = JSON.parse(readRepoFile(`backend/data/questions/${id}.json`)) as {
        questions: { difficulty: number; prompt: string; code?: string | null; answer: string; wrong: string[] }[]
      }
      const known = pool.questions.map(({ difficulty, prompt, code, answer, wrong }) => ({ difficulty, prompt, code: code || null, answer, wrong }))
      for (const question of MOCK_BOSS_QUESTIONS[id]) expect(known, `${id}: ${question.prompt}`).toContainEqual(question)
      for (const difficulty of [1, 2, 3]) {
        const count = MOCK_BOSS_QUESTIONS[id].filter((question) => question.difficulty === difficulty).length
        expect(count, `${id} ${difficulty}`).toBeGreaterThanOrEqual(MOCK_COMBAT.questionsPerDifficulty)
      }
    }
  })
})
