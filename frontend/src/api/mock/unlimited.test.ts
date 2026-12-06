import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MockQuestion } from './content.ts'
import { createMockBackend, type MockBackend, type MockOptions } from './server.ts'

/** The options test mode plays with: a ready player, nothing to wait for, and given questions. */

const player = { username: 'Tester', token: 'ready' }
let mock: MockBackend

function start(options: Partial<MockOptions> = {}) {
  mock = createMockBackend({
    getToken: () => player.token,
    latencyMs: 0,
    bots: false,
    joinWindowMs: 1_000,
    player,
    unlimited: true,
    ...options,
  })
}

async function call<T>(request: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(1)
  return request
}

/** Scans a spot, waits for the fight and answers every question right or wrong until it ends. */
async function fight(code: string, right: boolean, thinkMs = 100) {
  const scan = await call(mock.api.scan({ code }))
  expect(scan.outcome).toBe('joined')
  await vi.advanceTimersByTimeAsync(1_000)
  const prompts: string[] = []
  for (;;) {
    const { question } = await call(mock.api.me())
    if (!question) break
    prompts.push(question.prompt)
    await vi.advanceTimersByTimeAsync(thinkMs)
    const correct = mock.control.correctChoice()!
    await call(mock.api.answer(scan.round!.id, { seq: question.seq, choice: right ? correct : (correct + 1) % question.choices.length }))
  }
  const snapshot = await call(mock.api.me())
  return { result: snapshot.lastResult!, snapshot, prompts }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  mock.control.dispose()
  vi.useRealTimers()
})

describe('a ready player', () => {
  it('is there without registering', async () => {
    start()
    expect((await call(mock.api.me())).profile).toMatchObject({ username: 'Tester', score: 0 })
  })
})

describe('unlimited play', () => {
  it('starts no cooldown and asks for no email after a death', async () => {
    start()
    const first = await fight('rust-corner', false)
    expect(first.result).toMatchObject({ outcome: 'died', cooldownEndsAt: null })
    expect(first.snapshot.cooldowns).toEqual([])
    expect(first.snapshot.profile.needsEmail).toBe(false)
    expect((await fight('rust-corner', false)).result.outcome).toBe('died')
  })

  it('lets the holder fight for their own flag again', async () => {
    start()
    expect((await fight('web-cafe', true, 500)).result.capture).toBe('captured')
    expect((await fight('web-cafe', true, 900)).result).toMatchObject({ capture: 'too_slow', holderName: 'Tester' })
    expect((await fight('web-cafe', true, 100)).result).toMatchObject({ capture: 'captured', holderName: null })
  })

  it('keeps the real limits when it is off', async () => {
    start({ unlimited: false })
    await fight('rust-corner', false)
    expect((await call(mock.api.scan({ code: 'rust-corner' }))).outcome).toBe('cooldown')
  })
})

describe('given questions', () => {
  const pool: MockQuestion[] = ([1, 2, 3] as const).flatMap((difficulty) =>
    Array.from({ length: 30 }, (_, i) => ({ difficulty, prompt: `d${difficulty} q${i}`, code: null, answer: 'yes', wrong: ['no'] })),
  )

  it('are asked of their boss, with rising difficulty and none twice', async () => {
    start({ questions: { 'intellij-idea': pool } })
    const { prompts } = await fight('rust-corner', false)
    expect(prompts.length).toBeGreaterThan(4)
    expect(prompts.slice(0, 4).every((prompt) => prompt.startsWith('d1 '))).toBe(true)
    expect(prompts[4].startsWith('d2 ')).toBe(true)
    expect(new Set(prompts).size).toBe(prompts.length)
  })

  it('leave the other bosses the mock questions', async () => {
    start({ questions: { 'intellij-idea': pool } })
    const { prompts } = await fight('web-cafe', false)
    expect(prompts.some((prompt) => /^d\d q/.test(prompt))).toBe(false)
  })
})
