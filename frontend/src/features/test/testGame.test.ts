import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_BOSSES } from '../../api/mock/content.ts'
import { createMemoryStorage } from '../../store/index.ts'
import { POOLS } from './pools.ts'
import { createTestGame, TEST_JOIN_MS, TEST_PLAYER } from './testGame.ts'
import { asksForTestMode } from './testMode.ts'

describe('asking for test mode', () => {
  it('is turned on by the link, kept by the tab, and turned off by the link', () => {
    const tab = createMemoryStorage()
    expect(asksForTestMode('', () => tab)).toBe(false)
    expect(asksForTestMode('?test=1', () => tab)).toBe(true)
    expect(asksForTestMode('', () => tab)).toBe(true)
    expect(asksForTestMode('?test=0', () => tab)).toBe(false)
    expect(asksForTestMode('', () => tab)).toBe(false)
  })

  it('follows the link alone where storage is refused', () => {
    const refused = () => {
      throw new Error('no storage')
    }
    expect(asksForTestMode('?test=1', refused)).toBe(true)
    expect(asksForTestMode('', refused)).toBe(false)
  })
})

describe('the test game', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('has a question file for every boss of the mock', () => {
    for (const boss of MOCK_BOSSES) {
      const difficulties = new Set(POOLS[boss.id]?.map((question) => question.difficulty))
      expect([...difficulties].sort(), boss.id).toEqual([1, 2, 3])
    }
  })

  it('opens signed in, and fights with the questions of the boss', async () => {
    const { store, mock } = createTestGame({ latencyMs: 0 })
    store.start()
    await vi.advanceTimersByTimeAsync(10)
    expect(store.getState().profile).toMatchObject({ username: TEST_PLAYER.username, needsEmail: false })

    const scanned = store.actions.scan('idea-lab')
    await vi.advanceTimersByTimeAsync(TEST_JOIN_MS + 10)
    expect((await scanned).outcome).toBe('joined')
    const prompt = store.getState().question?.prompt
    expect(POOLS['intellij-idea'].map((question) => question.prompt)).toContain(prompt)

    store.stop()
    mock.control.dispose()
  })
})
