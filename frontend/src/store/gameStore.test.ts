import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockBackend, type MockBackend } from '../api/mock/server.ts'
import { createGameStore, type GameStore } from './gameStore.ts'
import { createMemoryStorage, type KeyValueStorage } from './persist.ts'

let mocks: MockBackend[] = []
let stores: GameStore[] = []

function open(storage: KeyValueStorage, mockStorage: KeyValueStorage, options: { bots?: boolean } = {}): GameStore {
  const store = createGameStore({
    storage,
    backend: (getToken) => {
      const mock = createMockBackend({
        getToken,
        storage: mockStorage,
        latencyMs: 0,
        bots: options.bots ?? false,
        joinWindowMs: 5_000,
        questionTimeMs: 4_000,
      })
      mocks.push(mock)
      return mock
    },
  })
  stores.push(store)
  return store
}

const tick = (ms = 1) => vi.advanceTimersByTimeAsync(ms)

/** Runs a request that waits on the mock's timers. */
async function run<T>(promise: Promise<T>): Promise<T> {
  const done = promise.then((value) => ({ value }))
  await tick()
  return (await done).value
}

async function registerAna(store: GameStore) {
  await run(store.actions.scan('booth'))
  await run(store.actions.register('ana', 'ana@example.com', true))
  await run(store.actions.scan('booth'))
  await tick()
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  for (const store of stores) store.stop()
  for (const mock of mocks) mock.control.dispose()
  stores = []
  mocks = []
  vi.useRealTimers()
})

describe('the first visit', () => {
  it('is ready without a token and asks to register at the booth', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    store.start()
    expect(store.getState().boot).toBe('ready')

    await run(store.actions.scan('booth'))
    expect(store.getState().scan).toMatchObject({ code: 'booth', result: { outcome: 'register' } })
  })

  it('sends a scan of a far POI to the booth', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await run(store.actions.scan('pycharm-hall'))
    expect(store.getState().scan?.result.outcome).toBe('go_to_booth')
  })

  it('registers, keeps the token and joins the fight', async () => {
    const storage = createMemoryStorage()
    const store = open(storage, createMemoryStorage())
    await registerAna(store)

    const state = store.getState()
    expect(state.profile?.username).toBe('ana')
    expect(state.round?.status).toBe('forming')
    expect(state.connection).toBe('open')
    expect(storage.getItem('bb.token')).toBe(state.token)
    expect(JSON.parse(storage.getItem('bb.fight')!)).toMatchObject({ poiId: 'booth' })
  })

  it('registers with a name and an email, without a scan and without a fight', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await run(store.actions.register('ana', 'ana@example.com', true))
    expect(store.getState()).toMatchObject({ profile: { username: 'ana', needsEmail: false }, round: null, scan: null })
  })

  it('shows the server error for a name that is taken', async () => {
    const mockStorage = createMemoryStorage()
    await registerAna(open(createMemoryStorage(), mockStorage))

    const other = open(createMemoryStorage(), mockStorage)
    await run(other.actions.scan('booth'))
    const failed = other.actions.register('ana', 'ana@example.com', true).catch((error: unknown) => error)
    await tick()
    expect(await failed).toMatchObject({ code: 'username_taken' })
  })
})

describe('a fight', () => {
  it('counts the join window down to the first question', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await registerAna(store)
    expect(store.getState().question).toBeNull()

    await tick(5_000)
    expect(store.getState().round?.status).toBe('running')
    expect(store.getState().question).toMatchObject({ seq: 1 })
  })

  it('wins, captures the flag and shows the result until it is seen', async () => {
    const storage = createMemoryStorage()
    const store = open(storage, createMemoryStorage())
    await registerAna(store)
    await tick(5_000)

    for (let i = 0; i < 40 && !store.getState().result; i++) {
      const answered = await run(store.actions.answer(mocks[0].control.correctChoice()!))
      expect(answered?.outcome).toBe('correct')
      await tick()
    }

    const state = store.getState()
    expect(state.result).toMatchObject({ outcome: 'won', capture: 'captured' })
    expect(state.profile).toMatchObject({ score: 100, needsEmail: false })
    expect(state.profile?.flags.map((flag) => flag.id)).toEqual(['booth'])
    expect(state.cooldowns.map((cooldown) => cooldown.poiId)).toEqual(['booth'])

    store.actions.acknowledgeResult()
    expect(store.getState()).toMatchObject({ result: null, round: null, hint: null })
    expect(storage.getItem('bb.acked')).toBe(state.result?.roundId)
    expect(storage.getItem('bb.fight')).toBeNull()

    // The server's snapshot of the finished fight must not bring the result back.
    await run(store.actions.refresh())
    expect(store.getState().result).toBeNull()
  })

  it('answers nothing when there is no question', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await registerAna(store)
    expect(await store.actions.answer(0)).toBeNull()
  })

  it('treats an answer that came too late as missed, not as an error', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await registerAna(store)
    await tick(5_000)
    const late = store.actions.answer(0)
    await tick(4_000)
    // The request and the deadline raced; either way nothing is thrown.
    await expect(late).resolves.toBeDefined()
    expect(store.getState().lastAnswer?.outcome).toMatch(/missed|wrong|correct/)
  })

  it('leaves for the points of dying', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await registerAna(store)
    await tick(5_000)
    await run(store.actions.leave())
    expect(store.getState().result).toMatchObject({ outcome: 'left', pointsDelta: -50 })
    expect(store.getState().profile?.score).toBe(-50)
  })

  it('shows a cancelled fight when the game is paused', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await registerAna(store)
    await tick(5_000)
    mocks[0].control.setPaused(true)
    await tick(10)
    expect(store.getState().result).toMatchObject({ outcome: 'cancelled', cancelReason: 'pause' })
    expect(store.getState().game?.status).toBe('paused')
  })

  it('follows a bot beating the player', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage(), { bots: true })
    await registerAna(store)
    await tick(600_000)
    expect(store.getState().result?.outcome).toMatch(/beaten|died/)
  })
})

describe('coming back', () => {
  it('restores the player from the token after a reload', async () => {
    const storage = createMemoryStorage()
    const mockStorage = createMemoryStorage()
    await registerAna(open(storage, mockStorage))

    const reloaded = open(storage, mockStorage)
    expect(reloaded.getState()).toMatchObject({ boot: 'loading', profile: null })
    expect(reloaded.getState().hint?.poiId).toBe('booth')
    reloaded.start()
    await tick()

    expect(reloaded.getState()).toMatchObject({ boot: 'ready', profile: { username: 'ana' }, connection: 'open' })
  })

  it('drops a token the server does not know', async () => {
    const storage = createMemoryStorage()
    storage.setItem('bb.token', 'forged')
    const store = open(storage, createMemoryStorage())
    store.start()
    await tick()

    expect(store.getState()).toMatchObject({ token: null, boot: 'ready' })
    expect(storage.getItem('bb.token')).toBeNull()
  })

  it('scans as a new player after the server forgets the old one', async () => {
    const storage = createMemoryStorage()
    storage.setItem('bb.token', 'forged')
    const store = open(storage, createMemoryStorage())
    const result = await run(store.actions.scan('booth'))
    expect(result.outcome).toBe('register')
    expect(store.getState().token).toBeNull()
  })

  it('reconnects after a drop and takes the new snapshot as the truth', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await registerAna(store)
    await tick(5_000)

    mocks[0].control.dropConnection(2_000)
    expect(store.getState().connection).toBe('reconnecting')
    await tick(2_001)
    expect(store.getState().connection).toBe('open')
    expect(store.getState().round?.status).toBe('running')
  })

  it('tells the screens when the server cannot be reached', async () => {
    const storage = createMemoryStorage()
    storage.setItem('bb.token', 'tok')
    const store = createGameStore({
      storage,
      backend: () => ({
        api: new Proxy({}, { get: () => () => Promise.reject(Object.assign(new Error('x'), { code: 'network' })) }) as never,
        live: { connect: () => ({ close() {}, wake() {} }) },
      }),
    })
    store.start()
    await tick()
    expect(store.getState().boot).toBe('offline')
  })
})

describe('email', () => {
  it('is not asked for again after the first fight, and can be changed', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await registerAna(store)
    await tick(5_000)
    await run(store.actions.leave())
    expect(store.getState().profile?.needsEmail).toBe(false)

    await run(store.actions.submitEmail(' ana@work.example.com ', true))
    expect(store.getState().profile).toMatchObject({ emailStatus: 'unverified', needsEmail: false })
  })
})

describe('the clock', () => {
  it('follows the server when the phone is wrong', async () => {
    const store = createGameStore({
      storage: createMemoryStorage(),
      now: () => Date.now() - 60_000,
      backend: (getToken) => createMockBackend({ getToken, latencyMs: 0, bots: false }),
    })
    await run(store.actions.scan('booth'))
    // `now` of the store is a minute behind the mock's, which uses the real clock.
    expect(Math.abs(store.getState().clockOffsetMs - 60_000)).toBeLessThan(50)
    expect(Math.abs(store.serverNow() - Date.now())).toBeLessThan(50)
  })
})
