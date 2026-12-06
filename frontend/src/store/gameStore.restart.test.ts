import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockBackend, type MockBackend } from '../api/mock/server.ts'
import { pickScreen } from '../pages/screens.ts'
import { createGameStore, type GameStore } from './gameStore.ts'
import { createMemoryStorage, type KeyValueStorage } from './persist.ts'
import { selectActiveCooldowns } from './selectors.ts'
import { watchWake, type WakeDocument, type WakeWindow } from './wake.ts'

/**
 * Restart and reconnect (roadmap I4), on the player's side, against the mock: a server that
 * restarts, a phone that loses its network or falls asleep, and a server that has forgotten
 * the player. The rules these follow are in `docs/FINDINGS.md`.
 */

let mocks: MockBackend[] = []
let stores: GameStore[] = []

const JOIN_MS = 5_000
const QUESTION_MS = 4_000

function open(storage: KeyValueStorage, mockStorage: KeyValueStorage): GameStore {
  const store = createGameStore({
    storage,
    backend: (getToken) => {
      const mock = createMockBackend({
        getToken,
        storage: mockStorage,
        latencyMs: 0,
        bots: false,
        joinWindowMs: JOIN_MS,
        questionTimeMs: QUESTION_MS,
      })
      mocks.push(mock)
      return mock
    },
  })
  stores.push(store)
  return store
}

const tick = (ms = 1) => vi.advanceTimersByTimeAsync(ms)

/** Lets a request that waits on the mock's timers finish, and gives its result or throws its error. */
async function run<T>(promise: Promise<T>): Promise<T> {
  const done = promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  )
  await tick()
  const outcome = await done
  if ('error' in outcome) throw outcome.error
  return outcome.value
}

/** What the player is looking at. */
const screen = (store: GameStore) => pickScreen(store.getState(), { name: 'home' }, { emailSkipped: false }).name

/** A registered player in the first question of a running fight. */
async function inFight() {
  const storage = createMemoryStorage()
  const store = open(storage, createMemoryStorage())
  await run(store.actions.scan('booth'))
  await run(store.actions.register('ana', 'ana@example.com', true))
  await run(store.actions.scan('booth'))
  await tick(JOIN_MS)
  expect(screen(store)).toBe('battle')
  expect(store.getState().question).toMatchObject({ seq: 1 })
  return { store, storage, mock: mocks[0] }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  for (const store of stores) store.stop()
  for (const mock of mocks) mock.control.dispose()
  stores = []
  mocks = []
  vi.useRealTimers()
})

describe('the server restarts, and the fight is forgotten', () => {
  it('keeps the old fight on screen while the server is away, and cannot answer it', async () => {
    const { store, mock } = await inFight()
    mock.control.restart({ downMs: 3_000 })
    await tick(1_000)

    expect(store.getState().connection).toBe('reconnecting')
    expect(screen(store)).toBe('battle')
    await expect(run(store.actions.answer(0))).rejects.toMatchObject({ code: 'network' })
    expect(store.getState().boot).toBe('ready')
  })

  it('takes the player to the menu when the fight is gone, with the question gone too', async () => {
    const { store, storage, mock } = await inFight()
    const token = store.getState().token
    mock.control.restart({ downMs: 3_000 })
    await tick(3_000 + 600)

    const state = store.getState()
    expect(state.connection).toBe('open')
    expect(state).toMatchObject({ round: null, question: null, result: null, hint: null, token })
    expect(screen(store)).toBe('menu')
    expect(storage.getItem('bb.fight')).toBeNull()
    expect(storage.getItem('bb.token')).toBe(token)
    // The same token still works for requests.
    await run(store.actions.refresh())
    expect(store.getState().profile?.username).toBe('ana')
  })

  it('learns of it from the 404 of a tap that comes before the socket does', async () => {
    const { store, mock } = await inFight()
    mock.control.restart({ downMs: 1_000 })
    await tick(1_100)
    // The server answers requests again, but the socket is still backing off.
    expect(store.getState().connection).toBe('reconnecting')
    expect(store.getState().question).not.toBeNull()

    await run(store.actions.answer(0))
    await tick()
    expect(store.getState()).toMatchObject({ round: null, question: null })
    expect(screen(store)).toBe('menu')
  })

  it('forgets a round that was still forming', async () => {
    const storage = createMemoryStorage()
    const store = open(storage, createMemoryStorage())
    await run(store.actions.scan('booth'))
    await run(store.actions.register('ana', 'ana@example.com', true))
    await run(store.actions.scan('booth'))
    expect(screen(store)).toBe('join')

    mocks[0].control.restart({ downMs: 1_000 })
    await tick(2_000)
    expect(screen(store)).toBe('menu')
    // The old round's countdown must not start a fight that does not exist.
    await tick(JOIN_MS)
    expect(store.getState()).toMatchObject({ round: null, question: null })
  })

  it('lets the player scan and fight again afterwards', async () => {
    const { store, mock } = await inFight()
    mock.control.restart({ downMs: 1_000 })
    await tick(2_000)

    const scan = await run(store.actions.scan('booth'))
    expect(scan.outcome).toBe('joined')
    expect(screen(store)).toBe('join')
    await tick(JOIN_MS)
    expect(screen(store)).toBe('battle')
    expect(store.getState().question).toMatchObject({ seq: 1 })
  })

  it('is no worse for two restarts in a row', async () => {
    const { store, mock } = await inFight()
    mock.control.restart({ downMs: 2_000 })
    await tick(500)
    mock.control.restart({ downMs: 2_000 })
    await tick(3_500)
    expect(store.getState().connection).toBe('open')
    expect(screen(store)).toBe('menu')
  })
})

describe('the server restarts, and the fights are cancelled', () => {
  it('shows a cancelled result, with nothing gained or lost', async () => {
    const { store, mock } = await inFight()
    const score = store.getState().profile?.score
    mock.control.restart({ cancelFights: true, downMs: 3_000 })
    await tick(3_000 + 600)

    const state = store.getState()
    expect(state).toMatchObject({ round: null, question: null })
    expect(state.result).toMatchObject({ outcome: 'cancelled', pointsDelta: 0, cooldownEndsAt: null, cancelReason: null })
    expect(state.profile?.score).toBe(score)
    expect(state.cooldowns).toEqual([])
    expect(screen(store)).toBe('result')
  })

  it('shows it once: seen, it does not come back', async () => {
    const { store, storage, mock } = await inFight()
    mock.control.restart({ cancelFights: true, downMs: 1_000 })
    await tick(2_000)
    store.actions.acknowledgeResult()
    // The email was given at registration, so nothing is asked.
    expect(screen(store)).toBe('menu')
    expect(storage.getItem('bb.acked')).not.toBeNull()

    await run(store.actions.refresh())
    expect(store.getState().result).toBeNull()
    expect(screen(store)).not.toBe('result')
  })

  it('cancels a forming round the same way', async () => {
    const store = open(createMemoryStorage(), createMemoryStorage())
    await run(store.actions.scan('booth'))
    await run(store.actions.register('ana', 'ana@example.com', true))
    await run(store.actions.scan('booth'))
    mocks[0].control.restart({ cancelFights: true, downMs: 1_000 })
    await tick(2_000)
    expect(store.getState().result).toMatchObject({ outcome: 'cancelled' })
    expect(screen(store)).toBe('result')
  })

  it('does not wait for a result that has already come', async () => {
    const { store, mock } = await inFight()
    mock.control.restart({ cancelFights: true, downMs: 1_000 })
    await tick(2_000)
    // The `finishing` screen must not appear: the result is on the screen from the snapshot.
    expect(screen(store)).not.toBe('finishing')
    await tick(5_000)
    expect(screen(store)).toBe('result')
  })
})

describe('the clock after a restart', () => {
  it('follows a server clock that jumped ahead', async () => {
    const { store, mock } = await inFight()
    mock.control.restart({ downMs: 1_000, clockJumpMs: 60_000 })
    await tick(2_000)
    expect(Math.abs(store.serverNow() - (Date.now() + 60_000))).toBeLessThan(50)
  })

  it('follows a server clock that went back, and still takes its snapshot', async () => {
    const { store, mock } = await inFight()
    mock.control.restart({ downMs: 1_000, clockJumpMs: -20_000 })
    await tick(2_000)
    expect(Math.abs(store.serverNow() - (Date.now() - 20_000))).toBeLessThan(50)
    // The snapshot is dated before fight events the app has seen, but it is the newer truth.
    expect(store.getState().round).toBeNull()
    expect(screen(store)).toBe('menu')
  })

  it('counts a cooldown down by the new clock', async () => {
    const { store, mock } = await inFight()
    await run(store.actions.leave())
    store.actions.acknowledgeResult()
    const [cooldown] = store.getState().cooldowns
    const before = cooldown.endsAt - store.serverNow()

    mock.control.restart({ downMs: 1_000, clockJumpMs: 60_000 })
    await tick(2_000)
    const left = selectActiveCooldowns(store.getState(), store.serverNow())
    expect(left).toHaveLength(1)
    // A minute of the server's clock passed that the phone did not see.
    expect(Math.abs(left[0].endsAt - store.serverNow() - (before - 60_000 - 2_000))).toBeLessThan(100)
  })
})

describe('the phone goes offline mid-fight', () => {
  it('finds the next question and the damage of the missed one after 5 seconds', async () => {
    const { store, mock } = await inFight()
    const full = store.getState().round?.fighters[0].health
    mock.control.goOffline(5_000)
    await tick(1_000)
    expect(store.getState().connection).toBe('reconnecting')
    // Nothing reaches the phone meanwhile: it still shows question 1.
    expect(store.getState().question).toMatchObject({ seq: 1 })

    await tick(4_200)
    const state = store.getState()
    expect(state.connection).toBe('open')
    expect(state.question).toMatchObject({ seq: 2 })
    expect(state.question!.deadlineAt).toBeGreaterThan(store.serverNow())
    const me = state.round!.fighters[0]
    expect(me.health).toBeLessThan(full!)
    expect(me.stacks).toBe(0)
    expect(screen(store)).toBe('battle')
  })

  it('answers the new question normally', async () => {
    const { store, mock } = await inFight()
    mock.control.goOffline(5_000)
    await tick(5_200)
    const answered = await run(store.actions.answer(mock.control.correctChoice()!, 2))
    expect(answered).toMatchObject({ seq: 2, outcome: 'correct' })
  })

  it('does not show the offline screen, which is for starting without a server', async () => {
    const { store, mock } = await inFight()
    mock.control.goOffline(5_000)
    await tick(2_000)
    await run(store.actions.refresh())
    expect(store.getState().boot).toBe('ready')
    expect(screen(store)).toBe('battle')
  })

  it('finds the fight over after 60 seconds, with the death it cost', async () => {
    const { store, mock } = await inFight()
    mock.control.goOffline(60_000)
    await tick(30_000)
    // Still the old picture, but not stuck: the connection banner shows.
    expect(store.getState().connection).toBe('reconnecting')
    expect(screen(store)).toBe('battle')

    await tick(31_000)
    const state = store.getState()
    expect(state.connection).toBe('open')
    expect(state.result).toMatchObject({ outcome: 'died', pointsDelta: -50 })
    expect(state).toMatchObject({ round: null, question: null })
    expect(state.profile?.score).toBe(-50)
    expect(state.cooldowns.map((cooldown) => cooldown.poiId)).toEqual(['booth'])
    expect(screen(store)).toBe('result')
  })

  it('shows the boss dead and the flag captured if the fight was won meanwhile', async () => {
    const { store, mock } = await inFight()
    mock.control.dropConnection(60_000)
    // The player cannot see it, but the server takes the answers (another tab, say).
    const roundId = store.getState().round!.id
    for (let seq = 1; seq < 40 && mock.control.correctChoice() !== null; seq++) {
      await run(mock.api.answer(roundId, { seq, choice: mock.control.correctChoice()! }))
    }
    store.actions.wake()
    await tick(10)
    expect(store.getState().result).toMatchObject({ outcome: 'won', capture: 'captured' })
    expect(store.getState().profile?.flags.map((flag) => flag.id)).toEqual(['booth'])
  })
})

describe('the phone wakes up', () => {
  /** Stands in for the page: fires `visibilitychange` and `online` by hand. */
  function page(visibility = 'visible') {
    const listeners = new Map<string, Set<() => void>>()
    const fire = (type: string) => listeners.get(type)?.forEach((listener) => listener())
    const target = {
      addEventListener: (type: string, listener: () => void) => void listeners.set(type, (listeners.get(type) ?? new Set()).add(listener)),
      removeEventListener: (type: string, listener: () => void) => void listeners.get(type)?.delete(listener),
    }
    const doc = { visibilityState: visibility, ...target } as WakeDocument & { visibilityState: string }
    const win: WakeWindow = target
    return { doc, win, fire, count: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0) }
  }

  it('reconnects at once, instead of waiting for the retry it had planned', async () => {
    const { store, mock } = await inFight()
    const { doc, win, fire } = page()
    watchWake(store, doc, win)

    // The socket died while the page slept, and the retry is a minute away.
    mock.control.dropConnection(60_000)
    await tick(10_000)
    expect(store.getState().connection).toBe('reconnecting')

    fire('visibilitychange')
    await tick(10)
    expect(store.getState().connection).toBe('open')
  })

  it('shows what happened while it slept, as soon as the server answers', async () => {
    const { store, mock } = await inFight()
    const { doc, win, fire } = page()
    watchWake(store, doc, win)

    mock.control.dropConnection(600_000)
    await tick(60_000)
    // The fight ran on without it and ended.
    expect(screen(store)).toBe('battle')

    fire('online')
    await tick(10)
    expect(store.getState().result).toMatchObject({ outcome: 'died' })
    expect(screen(store)).toBe('result')
  })

  it('leaves a page that is hidden alone', async () => {
    const { store, mock } = await inFight()
    const { doc, win, fire } = page('hidden')
    watchWake(store, doc, win)
    mock.control.dropConnection(60_000)
    await tick(5_000)

    fire('visibilitychange')
    await tick(10)
    expect(store.getState().connection).toBe('reconnecting')
  })

  it('stays quiet when the wake comes while the network is still down, and recovers when it is back', async () => {
    const { store, mock } = await inFight()
    const { doc, win, fire } = page()
    watchWake(store, doc, win)
    mock.control.goOffline(10_000)
    await tick(2_000)

    fire('visibilitychange')
    await tick(100)
    expect(store.getState()).toMatchObject({ boot: 'ready', connection: 'reconnecting' })
    expect(screen(store)).toBe('battle')

    await tick(9_000)
    expect(store.getState().connection).toBe('open')
  })

  it('stops listening when the app is closed', () => {
    const { store } = { store: open(createMemoryStorage(), createMemoryStorage()) }
    const { doc, win, count } = page()
    const stop = watchWake(store, doc, win)
    expect(count()).toBe(3)
    stop()
    expect(count()).toBe(0)
  })
})

describe('the server has forgotten the player', () => {
  it('signs out when a wipe comes mid-fight, and leaves nothing of the old fight on screen', async () => {
    const { store, storage, mock } = await inFight()
    mock.control.wipe()
    await tick(50)

    expect(store.getState()).toMatchObject({ token: null, profile: null, round: null, question: null, result: null, hint: null })
    expect(screen(store)).toBe('menu')
    expect(storage.getItem('bb.token')).toBeNull()
    expect(storage.getItem('bb.fight')).toBeNull()
  })

  it('signs out when the phone comes back with a token the server no longer knows', async () => {
    const { store, mock } = await inFight()
    mock.control.goOffline(5_000)
    await tick(1_000)
    mock.control.wipe()
    await tick(5_000)

    expect(store.getState()).toMatchObject({ token: null, profile: null, round: null })
    expect(screen(store)).toBe('menu')
    expect(store.getState().connection).toBe('closed')
  })

  it('signs out on the 401 of a tap when the socket is dead and nothing else has said so', async () => {
    const { store, mock } = await inFight()
    mock.control.dropConnection(600_000)
    mock.control.wipe()
    await tick(10)
    expect(store.getState().token).not.toBeNull()

    await expect(run(store.actions.answer(0))).rejects.toMatchObject({ code: 'unauthorized' })
    expect(store.getState()).toMatchObject({ token: null, profile: null, round: null })
    expect(screen(store)).toBe('menu')
  })

  it('signs out when the server restarts and has lost its players too', async () => {
    const storage = createMemoryStorage()
    storage.setItem('bb.token', 'old-token')
    const store = open(storage, createMemoryStorage())
    store.start()
    await tick(10)
    expect(store.getState()).toMatchObject({ token: null, boot: 'ready' })
    expect(screen(store)).toBe('menu')
  })

  it('registers again afterwards, with the name that was freed', async () => {
    const { store, mock } = await inFight()
    mock.control.wipe()
    await tick(50)

    await run(store.actions.scan('booth'))
    await run(store.actions.register('ana', 'ana@example.com', true))
    await run(store.actions.scan('booth'))
    await tick()
    expect(store.getState()).toMatchObject({ profile: { username: 'ana', score: 0 }, connection: 'open' })
    expect(screen(store)).toBe('join')
  })
})
