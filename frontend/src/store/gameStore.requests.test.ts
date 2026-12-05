import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/errors.ts'
import type { ApiClient, LiveHandlers } from '../api/types.ts'
import type { AnswerResult, ServerMessage } from '../types/index.ts'
import { answerResult, fighter, fightResult, question, round, snapshot } from './fixtures.ts'
import { createGameStore, type GameStore } from './gameStore.ts'
import { createMemoryStorage } from './persist.ts'

// A backend whose answers the test controls, to put requests and messages in an order the mock never produces.

interface Rig {
  store: GameStore
  api: { [Name in keyof ApiClient]: ReturnType<typeof vi.fn> }
  handlers: () => LiveHandlers
  send(message: ServerMessage): void
}

function rig(): Rig {
  const api = new Proxy({} as Rig['api'], {
    get: (target, name: string) => (target[name as keyof ApiClient] ??= vi.fn(() => Promise.reject(new Error(`unmocked ${name}`)))),
  })
  let live: LiveHandlers | null = null
  const storage = createMemoryStorage()
  storage.setItem('bb.token', 'tok')
  const store = createGameStore({
    storage,
    now: () => 20_000,
    backend: () => ({
      api: api as unknown as ApiClient,
      live: {
        connect: (_hello, handlers) => {
          live = handlers
          return { close() {}, wake() {} }
        },
      },
    }),
  })
  return { store, api, handlers: () => live!, send: (message) => live!.onMessage(message) }
}

const at = 12_000
const message = (type: ServerMessage['type'], data: unknown): ServerMessage => ({ type, at, data }) as ServerMessage

/** A started store with the player in a running fight and question 1 open. */
async function fighting(): Promise<Rig> {
  const r = rig()
  r.api.me.mockResolvedValue(snapshot({ serverTime: 10_000, round: round(), question: question(1) }))
  r.store.start()
  await Promise.resolve()
  await Promise.resolve()
  expect(r.store.getState().question?.seq).toBe(1)
  return r
}

describe('a snapshot that arrives late', () => {
  it('does not undo a question that came by the socket while the request was out', async () => {
    const r = rig()
    let answer!: (value: ReturnType<typeof snapshot>) => void
    r.api.me.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    r.store.start()
    r.send(message('player.snapshot', snapshot({ serverTime: 11_000, round: round(), question: question(1) })))
    r.send(message('question', { roundId: 'r1', playerId: 'p1', question: question(2) }))

    answer(snapshot({ serverTime: 10_000, round: round(), question: question(1) }))
    await Promise.resolve()
    await Promise.resolve()
    expect(r.store.getState().question?.seq).toBe(2)
  })
})

describe('a request that fails in a fight', () => {
  it('drops the token when an answer is refused as unauthorized', async () => {
    const r = await fighting()
    r.api.answer.mockRejectedValue(new ApiError('unauthorized', 'no', 401))
    await expect(r.store.actions.answer(0)).rejects.toMatchObject({ code: 'unauthorized' })
    expect(r.store.getState()).toMatchObject({ token: null, profile: null, round: null })
  })

  it('drops the token when leaving is refused as unauthorized', async () => {
    const r = await fighting()
    r.api.leave.mockRejectedValue(new ApiError('unauthorized', 'no', 401))
    await expect(r.store.actions.leave()).rejects.toMatchObject({ code: 'unauthorized' })
    expect(r.store.getState().token).toBeNull()
  })

  it('drops the token when saving the email is refused as unauthorized', async () => {
    const r = await fighting()
    r.api.setEmail.mockRejectedValue(new ApiError('unauthorized', 'no', 401))
    await expect(r.store.actions.submitEmail('a@b.co', true)).rejects.toMatchObject({ code: 'unauthorized' })
    expect(r.store.getState().token).toBeNull()
  })

  it('asks the server where the player stands when leaving finds the round over', async () => {
    const r = await fighting()
    r.api.leave.mockRejectedValue(new ApiError('not_in_round', 'no', 409))
    r.api.me.mockClear()
    r.api.me.mockResolvedValue(snapshot({ serverTime: 15_000, lastResult: fightResult({ outcome: 'beaten' }) }))
    await r.store.actions.leave()
    await Promise.resolve()
    await Promise.resolve()
    expect(r.api.me).toHaveBeenCalledTimes(1)
    expect(r.store.getState().result?.outcome).toBe('beaten')
  })

  it('keeps the fight and lets the player try again when an answer gets a server error', async () => {
    const r = await fighting()
    r.api.answer.mockRejectedValue(new ApiError('internal', 'boom', 500))
    await expect(r.store.actions.answer(1)).rejects.toMatchObject({ code: 'internal' })
    expect(r.store.getState().round?.id).toBe('r1')
    expect(r.store.getState().question?.seq).toBe(1)
  })

  it('answers the question the player tapped, not one that arrived a moment later', async () => {
    const r = await fighting()
    r.send(message('question', { roundId: 'r1', playerId: 'p1', question: question(2) }))
    r.api.answer.mockResolvedValue(answerResult({ seq: 2 }))
    expect(await r.store.actions.answer(1, 1)).toBeNull()
    expect(r.api.answer).not.toHaveBeenCalled()
  })
})

describe('the same answer by two routes', () => {
  it('shows the next question when the HTTP answer arrives after both messages', async () => {
    const r = await fighting()
    const result: AnswerResult = answerResult({ seq: 1 })
    let respond!: (value: AnswerResult) => void
    r.api.answer.mockReturnValue(new Promise((resolve) => (respond = resolve)))
    const pending = r.store.actions.answer(0, 1)
    r.send(message('answer.result', result))
    r.send(message('question', { roundId: 'r1', playerId: 'p1', question: question(2) }))
    respond(result)
    await pending
    expect(r.store.getState().question?.seq).toBe(2)
  })
})

describe('a fight that ended for the player', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('asks the server for the result when it does not arrive by the socket', async () => {
    const r = await fighting()
    r.api.me.mockClear()
    r.api.me.mockResolvedValue(snapshot({ serverTime: 15_000, lastResult: fightResult({ outcome: 'died' }) }))

    // The answer shows the player dead, and the socket never delivers fight.result.
    r.send(message('answer.result', answerResult({ outcome: 'wrong', fighter: fighter({ status: 'died', health: 0 }) })))
    expect(r.api.me).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2_000)

    expect(r.api.me).toHaveBeenCalledTimes(1)
    expect(r.store.getState().result?.outcome).toBe('died')
  })

  it('does not ask when the result arrives in time', async () => {
    const r = await fighting()
    r.api.me.mockClear()
    r.send(message('answer.result', answerResult({ outcome: 'wrong', fighter: fighter({ status: 'died', health: 0 }) })))
    r.send(message('fight.result', fightResult({ outcome: 'died' })))
    r.api.me.mockClear()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(r.api.me).not.toHaveBeenCalled()
  })
})
