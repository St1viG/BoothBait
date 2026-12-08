import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerMessage } from '../../types/index.ts'
import { ApiError } from '../errors.ts'
import { createMockBackend, type MockBackend } from './server.ts'

let token: string | null = null
let mock: MockBackend
let messages: ServerMessage[]

function start(options: Parameters<typeof createMockBackend>[0] extends infer T ? Partial<T> : never = {}) {
  mock = createMockBackend({
    getToken: () => token,
    latencyMs: 0,
    bots: false,
    joinWindowMs: 5_000,
    questionTimeMs: 4_000,
    ...options,
  })
}

async function settle(ms = 1) {
  await vi.advanceTimersByTimeAsync(ms)
}

/** Registers at the booth and listens, like the app does. */
async function registerAndListen(username = 'ana') {
  const scan = await call(mock.api.scan({ code: 'booth' }))
  expect(scan.outcome).toBe('register')
  const response = await call(mock.api.register({ username, code: 'booth', email: '', consent: false }))
  token = response.token
  messages = []
  mock.live.connect(
    { type: 'hello', role: 'player', token },
    { onMessage: (message) => messages.push(message), onStatus: () => {}, onRejected: () => {} },
  )
  await settle()
  return { ...response, scan: response.scan! }
}

/** Lets a request that waits on a timer finish. */
async function call<T>(promise: Promise<T>): Promise<T> {
  const pending = promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  )
  await settle()
  const outcome = await pending
  if ('error' in outcome) throw outcome.error
  return outcome.value
}

const ofType = <T extends ServerMessage['type']>(type: T) =>
  messages.filter((message): message is Extract<ServerMessage, { type: T }> => message.type === type)

beforeEach(() => {
  vi.useFakeTimers()
  token = null
  start()
})
afterEach(() => {
  mock.control.dispose()
  vi.useRealTimers()
})

describe('scanning', () => {
  it('sends an unregistered player to the booth', async () => {
    expect((await call(mock.api.scan({ code: 'pycharm-hall' }))).outcome).toBe('go_to_booth')
  })

  it('refuses codes that are not the game', async () => {
    await expect(call(mock.api.scan({ code: 'nonsense' }))).rejects.toMatchObject({ code: 'invalid_code' })
    await expect(call(mock.api.scan({ code: 'expired' }))).rejects.toMatchObject({ code: 'code_expired' })
  })

  it('gives each scenario code its refusal', async () => {
    await registerAndListen()
    // The booth fight is still forming, so look at a POI the player is not in.
    const outcomes: Record<string, string> = {
      'x-running': 'round_running',
      'x-full': 'round_full',
      'x-cooldown': 'cooldown',
      'x-paused': 'paused',
      'x-holder': 'holder',
    }
    for (const [code, outcome] of Object.entries(outcomes)) {
      expect((await call(mock.api.scan({ code }))).outcome, code).toBe(outcome)
    }
  })

  it('does not let a player fight in two places', async () => {
    await registerAndListen()
    const scan = await call(mock.api.scan({ code: 'pycharm-hall' }))
    expect(scan.outcome).toBe('already_fighting')
    expect(scan.round?.poiId).toBe('booth')
  })
})

describe('registering', () => {
  it('joins the first fight at once', async () => {
    const response = await registerAndListen()
    expect(response.profile.username).toBe('ana')
    expect(response.scan!.outcome).toBe('joined')
    expect(response.scan!.round?.status).toBe('forming')
    expect(response.scan!.round?.startsAt).toBeGreaterThan(Date.now())
  })

  it('checks the username and the code', async () => {
    await expect(call(mock.api.register({ username: '  ', code: 'booth', email: '', consent: false }))).rejects.toMatchObject({ code: 'invalid_username' })
    await expect(call(mock.api.register({ username: 'x'.repeat(21), code: 'booth', email: '', consent: false }))).rejects.toMatchObject({ code: 'invalid_username' })
    await expect(call(mock.api.register({ username: 'ana', code: 'pycharm-hall', email: '', consent: false }))).rejects.toMatchObject({ code: 'not_booth_code' })
    await registerAndListen('Ana')
    await expect(call(mock.api.register({ username: 'ANA', code: 'booth', email: '', consent: false }))).rejects.toMatchObject({ code: 'username_taken' })
  })

  it('answers a bad token with unauthorized', async () => {
    token = 'nope'
    await expect(call(mock.api.me())).rejects.toBeInstanceOf(ApiError)
    await expect(call(mock.api.me())).rejects.toMatchObject({ code: 'unauthorized' })
  })

  it('refuses a live connection with a bad token', async () => {
    const onRejected = vi.fn()
    mock.live.connect({ type: 'hello', role: 'player', token: 'nope' }, { onMessage: () => {}, onStatus: () => {}, onRejected })
    await settle()
    expect(onRejected).toHaveBeenCalledOnce()
  })
})

describe('a fight', () => {
  it('starts after the join window with the first question', async () => {
    await registerAndListen()
    expect(ofType('player.snapshot')).toHaveLength(1)
    expect(ofType('question')).toHaveLength(0)

    await settle(5_000)
    expect(ofType('round.updated').at(-1)?.data.status).toBe('running')
    const question = ofType('question')[0].data.question
    expect(question).toMatchObject({ seq: 1, difficulty: 1 })
    expect(question.choices).toHaveLength(4)
    expect(question.deadlineAt - question.askedAt).toBe(4_000)
  })

  it('wins by answering right: captures the flag and gets points', async () => {
    await registerAndListen()
    await settle(5_000)
    const roundId = ofType('round.updated').at(-1)!.data.id

    for (let seq = 1; seq < 40 && ofType('fight.result').length === 0; seq++) {
      const choice = mock.control.correctChoice()!
      const result = await call(mock.api.answer(roundId, { seq, choice }))
      expect(result.outcome).toBe('correct')
      expect(result.correctChoice).toBe(choice)
    }

    const result = ofType('fight.result')[0].data
    expect(result).toMatchObject({ outcome: 'won', capture: 'captured', pointsDelta: 100, score: 100 })
    expect(result.cooldownEndsAt).toBeGreaterThan(Date.now())
    expect(ofType('flag.captured')[0].data.holder?.username).toBe('ana')

    const snapshot = await call(mock.api.me())
    expect(snapshot.round).toBeNull()
    expect(snapshot.lastResult?.outcome).toBe('won')
    expect(snapshot.profile).toMatchObject({ score: 100, needsEmail: true })
    expect(snapshot.profile.flags.map((flag) => flag.id)).toEqual(['booth'])
    expect(snapshot.cooldowns.map((cooldown) => cooldown.poiId)).toEqual(['booth'])
  })

  it('counts the stats of the profile: bosses, wins, flags, answers and the best streak', async () => {
    const { profile } = await registerAndListen()
    expect(profile.stats).toEqual({ bossWins: {}, bossesFought: [], flagsCaptured: 0, flagsLost: 0, answersRight: 0, answersTotal: 0, bestStreak: 0 })
    await settle(5_000)
    const round = ofType('round.updated').at(-1)!.data
    expect((await call(mock.api.me())).profile.stats.bossesFought).toEqual([round.bossId])

    await call(mock.api.answer(round.id, { seq: 1, choice: (mock.control.correctChoice()! + 1) % 4 }))
    let seq = 2
    for (; seq < 40 && ofType('fight.result').length === 0; seq++) {
      await call(mock.api.answer(round.id, { seq, choice: mock.control.correctChoice()! }))
    }
    const right = seq - 2
    const { stats } = (await call(mock.api.me())).profile
    expect(stats).toEqual({
      bossWins: { [round.bossId]: 1 },
      bossesFought: [round.bossId],
      flagsCaptured: 1,
      flagsLost: 0,
      answersRight: right,
      answersTotal: right + 1,
      bestStreak: right,
    })
  })

  it('dies on wrong answers and loses points', async () => {
    await registerAndListen()
    await settle(5_000)
    const roundId = ofType('round.updated').at(-1)!.data.id

    for (let seq = 1; seq < 40 && ofType('fight.result').length === 0; seq++) {
      const wrong = (mock.control.correctChoice()! + 1) % 4
      await call(mock.api.answer(roundId, { seq, choice: wrong }))
    }
    expect(ofType('fight.result')[0].data).toMatchObject({ outcome: 'died', pointsDelta: 0, score: 0 })
  })

  it('counts a question nobody answers as missed, and keeps asking', async () => {
    await registerAndListen()
    await settle(5_000)
    await settle(4_000)

    expect(ofType('answer.result')[0].data).toMatchObject({ seq: 1, outcome: 'missed', choice: null, playerDamage: 10 })
    expect(ofType('question').map((message) => message.data.question.seq)).toEqual([1, 2])
  })

  it('rejects an answer that is late, stale or out of range', async () => {
    await registerAndListen()
    await settle(5_000)
    const roundId = ofType('round.updated').at(-1)!.data.id

    await expect(call(mock.api.answer(roundId, { seq: 7, choice: 0 }))).rejects.toMatchObject({ code: 'question_closed' })
    await expect(call(mock.api.answer(roundId, { seq: 1, choice: 9 }))).rejects.toMatchObject({ code: 'invalid_choice' })
    await expect(call(mock.api.answer('nope', { seq: 1, choice: 0 }))).rejects.toMatchObject({ code: 'round_not_found' })
    await settle(4_000)
    await expect(call(mock.api.answer(roundId, { seq: 1, choice: 0 }))).rejects.toMatchObject({ code: 'question_closed' })
  })

  it('leaving costs the points of dying and starts a cooldown', async () => {
    await registerAndListen()
    await settle(5_000)
    const roundId = ofType('round.updated').at(-1)!.data.id
    const result = await call(mock.api.leave(roundId))
    expect(result).toMatchObject({ outcome: 'left', pointsDelta: 0 })
    expect(result.cooldownEndsAt).not.toBeNull()
    await expect(call(mock.api.leave(roundId))).rejects.toMatchObject({ code: 'not_in_round' })
    expect((await call(mock.api.scan({ code: 'booth' }))).outcome).toBe('cooldown')
  })

  it('leaving before the start is free', async () => {
    const { scan } = await registerAndListen()
    const result = await call(mock.api.leave(scan.round!.id))
    expect(result).toMatchObject({ outcome: 'left', pointsDelta: 0, cooldownEndsAt: null })
  })

  it('cancels a running fight when the game is paused', async () => {
    await registerAndListen()
    await settle(5_000)
    mock.control.setPaused(true)
    await settle()
    expect(ofType('fight.result')[0].data).toMatchObject({ outcome: 'cancelled', cancelReason: 'pause', pointsDelta: 0, cooldownEndsAt: null })
    expect(ofType('game.updated')[0].data.status).toBe('paused')
    expect((await call(mock.api.scan({ code: 'pycharm-hall' }))).outcome).toBe('paused')
  })

  it('gives everyone in a round the same questions', async () => {
    const first = await registerAndListen('ana')
    const firstToken = token
    const second = await call(mock.api.register({ username: 'ben', code: 'booth', email: '', consent: false }))
    expect(second.scan!.round?.id).toBe(first.scan.round?.id)
    await settle(5_000)

    const forAna = ofType('question')[0].data.question
    token = second.token
    const forBen = (await call(mock.api.me())).question
    expect(forBen).toMatchObject({ seq: 1, prompt: forAna.prompt, choices: forAna.choices })
    token = firstToken
  })

  it('adds bots to a forming round, and a bot can win the race', async () => {
    mock.control.dispose()
    start({ bots: true, random: () => 0.1 })
    await registerAndListen()
    await settle(5_000)
    expect(ofType('round.updated').at(-1)!.data.fighters.length).toBeGreaterThan(1)

    await settle(600_000)
    const result = ofType('fight.result').at(-1)?.data
    expect(result?.outcome).toMatch(/beaten|died/)
  })
})

describe('email', () => {
  it('checks the address and the consent', async () => {
    await registerAndListen()
    await expect(call(mock.api.setEmail({ email: 'nope', consent: true }))).rejects.toMatchObject({ code: 'invalid_email' })
    await expect(call(mock.api.setEmail({ email: 'ana@example.com', consent: false }))).rejects.toMatchObject({ code: 'consent_required' })
    const profile = await call(mock.api.setEmail({ email: 'ana@example.com', consent: true }))
    expect(profile.emailStatus).toBe('unverified')
  })
})

describe('connection', () => {
  it('comes back with a new snapshot after a drop', async () => {
    await registerAndListen()
    const statuses: string[] = []
    const received: ServerMessage[] = []
    token = token ?? ''
    mock.live.connect(
      { type: 'hello', role: 'player', token },
      { onMessage: (message) => received.push(message), onStatus: (status) => statuses.push(status), onRejected: () => {} },
    )
    await settle()
    expect(statuses).toEqual(['connecting', 'open'])

    mock.control.dropConnection(1_000)
    expect(statuses.at(-1)).toBe('reconnecting')
    await settle(1_001)
    expect(statuses.slice(-2)).toEqual(['connecting', 'open'])
    expect(received.filter((message) => message.type === 'player.snapshot')).toHaveLength(2)
  })

  it('keeps players across a reload when given storage', async () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
    }
    mock.control.dispose()
    start({ storage })
    const response = await registerAndListen()

    mock.control.dispose()
    start({ storage })
    token = response.token
    const { profile } = await call(mock.api.me())
    expect(profile.username).toBe('ana')
    expect(profile.stats.bossesFought).toEqual([])
  })
})

describe('restart and going offline', () => {
  /** Opens a socket the way the app does and writes down what it hears. */
  async function listen() {
    const statuses: string[] = []
    const heard: ServerMessage[] = []
    const connection = mock.live.connect(
      { type: 'hello', role: 'player', token },
      { onMessage: (message) => heard.push(message), onStatus: (status) => statuses.push(status), onRejected: () => {} },
    )
    await settle()
    return { statuses, heard, connection }
  }

  it('drops the socket, fails requests while away and brings the sockets back after the requests', async () => {
    await registerAndListen()
    await settle(5_000)
    const { statuses } = await listen()

    mock.control.restart({ downMs: 2_000 })
    expect(statuses.at(-1)).toBe('reconnecting')
    await expect(call(mock.api.me())).rejects.toMatchObject({ code: 'network' })

    await settle(2_000)
    expect((await call(mock.api.me())).profile.username).toBe('ana')
    expect(statuses.at(-1)).toBe('reconnecting')
    await settle(600)
    expect(statuses.slice(-2)).toEqual(['connecting', 'open'])
  })

  it('keeps trying while the server is still away', async () => {
    await registerAndListen()
    const { statuses } = await listen()
    mock.control.goOffline(10_000)
    await settle(5_000)
    expect(statuses.at(-1)).toBe('reconnecting')
    await settle(5_100)
    expect(statuses.at(-1)).toBe('open')
  })

  it('forgets the round and the open question, and answers a tap with 404', async () => {
    const response = await registerAndListen()
    await settle(5_000)
    const roundId = response.scan!.round!.id
    mock.control.restart({ downMs: 1_000 })
    await settle(1_000)

    const me = await call(mock.api.me())
    expect(me).toMatchObject({ round: null, question: null, lastResult: null })
    expect(mock.control.correctChoice()).toBeNull()
    await expect(call(mock.api.answer(roundId, { seq: 1, choice: 0 }))).rejects.toMatchObject({ code: 'round_not_found' })
    // Nothing is left running that would ask, miss or fight on behalf of the forgotten round.
    await settle(60_000)
    expect((await call(mock.api.me())).round).toBeNull()
  })

  it('keeps players, scores, flags and cooldowns', async () => {
    const response = await registerAndListen()
    await settle(5_000)
    await call(mock.api.leave(response.scan!.round!.id))
    const before = await call(mock.api.me())
    expect(before.cooldowns).toHaveLength(1)

    mock.control.restart({ downMs: 1_000 })
    await settle(1_000)
    const after = await call(mock.api.me())
    expect(after.profile).toEqual(before.profile)
    expect(after.cooldowns).toEqual(before.cooldowns)
    expect(after.lastResult).toEqual(before.lastResult)
  })

  it('cancels the fights, by the snapshot only, with nothing gained or lost', async () => {
    await registerAndListen()
    await settle(5_000)
    const score = (await call(mock.api.me())).profile.score
    const { heard } = await listen()
    heard.length = 0

    mock.control.restart({ cancelFights: true, downMs: 1_000 })
    await settle(1_000)
    const me = await call(mock.api.me())
    expect(me.round).toBeNull()
    expect(me.profile.score).toBe(score)
    expect(me.cooldowns).toEqual([])
    expect(me.lastResult).toMatchObject({ outcome: 'cancelled', cancelReason: null, pointsDelta: 0, cooldownEndsAt: null })
    // The socket was gone when it happened: it is told by its first snapshot, not by a `fight.result`.
    await settle(600)
    expect(heard.map((message) => message.type)).toEqual(['player.snapshot'])
    expect(ofType('player.snapshot').at(-1)!.data.lastResult?.outcome).toBe('cancelled')
  })

  it('moves the server clock', async () => {
    await registerAndListen()
    const before = (await call(mock.api.me())).serverTime
    mock.control.restart({ downMs: 100, clockJumpMs: -20_000 })
    await settle(100)
    const after = (await call(mock.api.me())).serverTime
    expect(after).toBeLessThan(before - 19_000)
  })

  it('does not bring a closed socket back', async () => {
    await registerAndListen()
    const { statuses, connection } = await listen()
    mock.control.dropConnection(1_000)
    connection.close()
    await settle(2_000)
    expect(statuses.at(-1)).toBe('closed')
  })

  it('wakes a socket that is waiting to retry, if the server is there', async () => {
    await registerAndListen()
    const { statuses, connection } = await listen()
    mock.control.dropConnection(60_000)
    connection.wake()
    await settle()
    expect(statuses.at(-1)).toBe('open')

    mock.control.goOffline(60_000)
    connection.wake()
    await settle(1_000)
    expect(statuses.at(-1)).toBe('reconnecting')
  })
})

describe('registering without a code', () => {
  it('takes a name and an email, and starts no fight', async () => {
    start()
    const request = { username: 'ana', code: '', email: 'ana@example.com', consent: true }
    await expect(call(mock.api.register({ ...request, consent: false }))).rejects.toMatchObject({ code: 'consent_required' })
    expect(await call(mock.api.register(request))).toMatchObject({ scan: null, profile: { emailStatus: 'unverified' } })
  })
})

describe('passive points', () => {
  /** Beats the booth's boss, so that the player holds its flag. */
  async function captureBooth() {
    await registerAndListen()
    await settle(5_000)
    const roundId = ofType('round.updated').at(-1)!.data.id
    for (let seq = 1; seq < 40 && ofType('fight.result').length === 0; seq++) {
      await call(mock.api.answer(roundId, { seq, choice: mock.control.correctChoice()! }))
    }
  }
  const score = async () => (await call(mock.api.me())).profile.score

  it('pays the holder of a flag as time passes, and tells them', async () => {
    await captureBooth()
    await settle(60_000)
    // 100 for the capture, and 10 a minute. The last tick can be up to 10 s old.
    expect(await score()).toBeGreaterThanOrEqual(108)
    expect(await score()).toBeLessThanOrEqual(110)
    expect(ofType('player.snapshot').at(-1)!.data.profile.score).toBe(await score())
  })

  it('lowers the rate the longer a flag is held, down to the floor', async () => {
    await captureBooth()
    await settle(3_600_000)
    // Five minutes each at 10, 9 ... 3 a minute, then 20 minutes at 2: 100 + 260 + 40.
    expect(await score()).toBeGreaterThanOrEqual(399)
    expect(await score()).toBeLessThanOrEqual(400)
    expect((await call(mock.api.display())).pois.find((poi) => poi.id === 'booth')!.holder!.passivePointsPerMinute).toBe(2)
  })

  it('pays nothing for the time of a pause', async () => {
    await captureBooth()
    mock.control.setPaused(true)
    const before = await score()
    await settle(120_000)
    mock.control.setPaused(false)
    await settle(10_000)
    expect((await score()) - before).toBeLessThanOrEqual(2)
  })
})

describe('saved progress', () => {
  it('forgets the flags and cooldowns of a spot that is gone', async () => {
    mock.control.dispose()
    const saved = [
      {
        id: 'player-1',
        username: 'ana',
        token: 'old',
        score: 100,
        holds: { 'gone-spot': { timeMs: 1, capturedAt: 0 } },
        cooldowns: { 'gone-spot': Date.now() + 60_000 },
      },
    ]
    token = 'old'
    start({ storage: { getItem: () => JSON.stringify(saved), setItem: () => {} } as unknown as Storage })
    const { profile, cooldowns } = await call(mock.api.me())
    expect(profile).toMatchObject({ username: 'ana', score: 100, flags: [] })
    expect(cooldowns).toEqual([])
  })
})
