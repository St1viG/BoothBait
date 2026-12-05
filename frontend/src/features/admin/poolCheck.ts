// Checks a question pool before it is uploaded, with the rules of
// backend/data/questions/README.md and QuestionPool.Validate in the Go model.
// The server checks again; this only saves a round trip and names every problem.
import type { PoolQuestion, QuestionPool } from '../../types'

const BOSS_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
const POOL_KEYS = new Set(['bossId', 'bossName', 'questions'])
const QUESTION_KEYS = new Set(['id', 'difficulty', 'topic', 'prompt', 'code', 'answer', 'wrong'])

export interface PoolCheck {
  /** The pool as the API expects it, with absent optional fields as null; null if it cannot be read. */
  pool: QuestionPool | null
  problems: string[]
  /** Questions per difficulty, 1 to 3. */
  counts: [number, number, number]
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/** Reads a pool file's text and lists every rule it breaks. */
export function checkPoolText(text: string, expectedBossId?: string): PoolCheck {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { pool: null, problems: [`Not valid JSON: ${(error as Error).message}`], counts: [0, 0, 0] }
  }
  return checkPool(raw, expectedBossId)
}

export function checkPool(raw: unknown, expectedBossId?: string): PoolCheck {
  const problems: string[] = []
  const counts: [number, number, number] = [0, 0, 0]
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { pool: null, problems: ['The file must hold one JSON object'], counts }
  }
  const data = raw as Record<string, unknown>
  for (const key of Object.keys(data)) if (!POOL_KEYS.has(key)) problems.push(`Unknown field "${key}"`)

  const bossId = data.bossId
  if (typeof bossId !== 'string' || !BOSS_ID.test(bossId)) {
    problems.push('bossId must be lower case letters, digits and single hyphens')
  } else if (expectedBossId !== undefined && bossId !== expectedBossId) {
    problems.push(`bossId is "${bossId}", but this is the pool of "${expectedBossId}"`)
  }
  if (!filled(data.bossName)) problems.push('bossName must not be empty')
  if (!Array.isArray(data.questions)) {
    problems.push('questions must be a list')
    return { pool: null, problems, counts }
  }

  const ids = new Set<string>()
  const questions: PoolQuestion[] = data.questions.map((item: unknown, i) => {
    const q = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>
    const name = `Question ${i + 1}${typeof q.id === 'string' ? ` (${q.id})` : ''}`
    for (const key of Object.keys(q)) if (!QUESTION_KEYS.has(key)) problems.push(`${name}: unknown field "${key}"`)

    const id = typeof q.id === 'string' ? q.id : ''
    const prefix = `${String(bossId)}-`
    if (!id.startsWith(prefix) || id.length === prefix.length) problems.push(`${name}: id must start with "${prefix}"`)
    if (ids.has(id)) problems.push(`${name}: id is used twice`)
    ids.add(id)

    const difficulty = q.difficulty
    if (difficulty === 1 || difficulty === 2 || difficulty === 3) counts[difficulty - 1]++
    else problems.push(`${name}: difficulty must be 1, 2 or 3`)

    if (q.topic !== undefined && q.topic !== null && q.topic !== 'language' && q.topic !== 'ide') {
      problems.push(`${name}: topic must be "language" or "ide"`)
    }
    if (!filled(q.prompt)) problems.push(`${name}: prompt must not be empty`)
    if (q.code !== undefined && q.code !== null && !filled(q.code)) problems.push(`${name}: leave code out rather than empty`)
    if (!filled(q.answer)) problems.push(`${name}: answer must not be empty`)

    const wrong = Array.isArray(q.wrong) ? q.wrong : []
    if (wrong.length < 1 || wrong.length > 3) problems.push(`${name}: wrong must hold 1 to 3 answers`)
    const seen = new Set([String(q.answer ?? '').trim()])
    for (const w of wrong) {
      if (!filled(w)) problems.push(`${name}: a wrong answer is empty`)
      else if (seen.has(w.trim())) problems.push(`${name}: choice "${w}" appears twice`)
      else seen.add(w.trim())
    }

    return {
      id,
      difficulty: Number(difficulty),
      topic: q.topic === 'language' || q.topic === 'ide' ? q.topic : null,
      prompt: String(q.prompt ?? ''),
      code: typeof q.code === 'string' ? q.code : null,
      answer: String(q.answer ?? ''),
      wrong: wrong.map(String),
    }
  })

  counts.forEach((count, i) => {
    if (count === 0) problems.push(`No question has difficulty ${i + 1}`)
  })

  const pool = problems.length === 0 ? { bossId: String(bossId), bossName: String(data.bossName), questions } : null
  return { pool, problems, counts }
}
