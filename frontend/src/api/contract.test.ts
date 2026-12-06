import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enumValues, messageProblems, problems, readRepoFile, seen } from '../../tests/contract-schema.ts'
import type { ErrorCode, Hello, ScanOutcome, ScanResult, ServerMessage } from '../types/index.ts'
import { ApiError, errorFromResponse } from './errors.ts'
import { createMockBackend, MOCK_SCAN_SCENARIOS, type MockBackend } from './mock/server.ts'

/**
 * Drives the mock through a whole game and checks every answer and every WebSocket
 * message against the contract: the generated types (read from `api.gen.ts`, see
 * `tests/contract-schema.ts`), and the tables of `docs/API.md` for error statuses and
 * scan outcomes. The real client and the Go server must behave the same way, so a
 * failure here is a deviation of the mock, not a matter of taste.
 */

// ---- the tables of docs/API.md --------------------------------------------------

const docs = readRepoFile('docs/API.md')

/** `| \`code\` | status | meaning |` rows of the Errors table. */
const errorStatuses = new Map<string, number>(
  [...docs.matchAll(/^\| `(\w+)` \| (\d{3}) \|/gm)].map((row) => [row[1], Number(row[2])]),
)

type RoundShape = 'null' | 'round'
type RetryShape = 'null' | 'time' | 'null or time'

/** The `round` and `retryAt` columns of the `POST /api/scan` table. */
const scanTable: Record<ScanOutcome, { round: RoundShape; retryAt: RetryShape }> = {
  register: { round: 'null', retryAt: 'null' },
  go_to_booth: { round: 'null', retryAt: 'null' },
  joined: { round: 'round', retryAt: 'null' },
  already_fighting: { round: 'round', retryAt: 'null' },
  not_started: { round: 'null', retryAt: 'null' },
  paused: { round: 'null', retryAt: 'null or time' }, // End of the time of peace, if scheduled
  ended: { round: 'null', retryAt: 'null' },
  closing_soon: { round: 'null', retryAt: 'null or time' }, // Null before the game end
  unavailable: { round: 'null', retryAt: 'null' },
  holder: { round: 'null', retryAt: 'null' },
  cooldown: { round: 'null', retryAt: 'time' },
  round_running: { round: 'null', retryAt: 'null' },
  round_full: { round: 'null', retryAt: 'null' },
}

describe('the tables of docs/API.md', () => {
  it('list the same error codes as the generated ErrorCode', () => {
    expect([...errorStatuses.keys()].sort()).toEqual(enumValues('ErrorCode').sort())
  })

  it('list the same statuses as the Go server sends', () => {
    const go = readRepoFile('backend/internal/model/api.go')
    const names = new Map([...go.matchAll(/^\s*(Err\w+)\s+ErrorCode = "(\w+)"/gm)].map((row) => [row[1], row[2]]))
    const statuses: Record<string, number> = {
      StatusBadRequest: 400, StatusUnauthorized: 401, StatusForbidden: 403, StatusNotFound: 404,
      StatusConflict: 409, StatusGone: 410, StatusTooManyRequests: 429, StatusInternalServerError: 500,
      StatusServiceUnavailable: 503,
    }
    const fromGo = new Map(
      [...go.matchAll(/^\s*(Err\w+):\s+http\.(\w+),/gm)].map((row) => [names.get(row[1])!, statuses[row[2]]]),
    )
    expect(fromGo.size).toBe(errorStatuses.size)
    expect(Object.fromEntries(fromGo)).toEqual(Object.fromEntries(errorStatuses))
  })

  it('cover every scan outcome of the generated type', () => {
    expect(Object.keys(scanTable).sort()).toEqual(enumValues('ScanOutcome').sort())
  })
})

describe('the checker itself', () => {
  const game = { status: 'running', pauseKind: null, resumesAt: null, nextPeaceAt: null, endsAt: null, fightsBlockedAt: null, nextFlagResetAt: 1 }

  it('accepts a value of the type and refuses what the contract forbids', () => {
    expect(problems(game, 'Game')).toEqual([])
    const { resumesAt: _omitted, ...left } = game
    expect(problems(left, 'Game')).toEqual(['Game.resumesAt is missing (a Game never leaves a field out)'])
    expect(problems({ ...game, endsAt: undefined }, 'Game')[0]).toContain('Game.endsAt is undefined')
    expect(problems({ ...game, extra: 1 }, 'Game')).toEqual(['Game.extra is not a field of Game'])
    expect(problems({ ...game, status: 'sleeping' }, 'Game')[0]).toContain('Game.status')
    expect(problems({ ...game, pauseKind: 'sometimes' }, 'Game')[0]).toContain('Game.pauseKind')
    expect(problems({ ...game, nextFlagResetAt: 1.5 }, 'Game')[0]).toContain('fits none')
    expect(problems({ ...game, status: null }, 'Game')[0]).toContain('is null')
    expect(problems({ code: 'bad_request', message: 'm' }, 'APIError')).toEqual([])
    expect(problems({ code: 'teapot', message: 'm' }, 'APIError')).not.toEqual([])
  })

  it('checks a message by its type', () => {
    expect(messageProblems({ type: 'ping', at: 1, data: {} })).toEqual([])
    expect(messageProblems({ type: 'game.reset', at: 1, data: { kind: 'nonsense' } })).not.toEqual([])
    expect(messageProblems({ type: 'ping', data: {} })).not.toEqual([])
    expect(messageProblems({ type: 'unknown', at: 1, data: {} })).not.toEqual([])
  })
})

describe('errorFromResponse', () => {
  it('gives every code of the contract back when the body names it, with any status', () => {
    for (const [code, status] of errorStatuses) {
      const error = errorFromResponse(status, { code, message: 'm' })
      expect(error, code).toMatchObject({ code, status, message: 'm' })
    }
  })

  it('guesses the code from the status when there is no body, for the statuses with one code', () => {
    const guesses: Record<number, ErrorCode> = { 400: 'bad_request', 401: 'unauthorized', 404: 'not_found', 429: 'too_many_requests', 500: 'internal' }
    for (const [status, code] of Object.entries(guesses)) {
      expect(errorFromResponse(Number(status), undefined).code, status).toBe(code)
    }
  })
})

// ---- driving the mock ------------------------------------------------------------

let token: string | null
let mock: MockBackend
let wire: ServerMessage[]
let wireProblems: string[]
const wireTypes = new Set<string>()
const outcomesSeen = new Set<string>()
const errorsSeen = new Set<string>()
const viewTokens = new Map<string, string>()

function start() {
  mock = createMockBackend({ getToken: () => token, latencyMs: 0, bots: false, joinWindowMs: 5_000, questionTimeMs: 4_000 })
}

async function settle(ms = 1) {
  await vi.advanceTimersByTimeAsync(ms)
}

/** Lets a request that waits on a timer finish. */
async function pump<T>(promise: Promise<T>): Promise<T> {
  const pending = promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  )
  await settle()
  const outcome = await pending
  if ('error' in outcome) throw outcome.error
  return outcome.value
}

function expectConforms(value: unknown, type: string) {
  expect(problems(value, type), `${type} from the mock`).toEqual([])
  // What goes over the wire is JSON, where `undefined` would silently drop a key.
  expect(problems(JSON.parse(JSON.stringify(value)), type), `${type} after JSON`).toEqual([])
}

function expectScanRules(scan: ScanResult) {
  const rule = scanTable[scan.outcome]
  expect(rule, `unknown outcome ${scan.outcome}`).toBeDefined()
  expect(scan.round === null ? 'null' : 'round', `round of ${scan.outcome}`).toBe(rule.round)
  const retry = scan.retryAt === null ? 'null' : 'time'
  if (rule.retryAt === 'null or time') expect(['null', 'time']).toContain(retry)
  else expect(retry, `retryAt of ${scan.outcome}`).toBe(rule.retryAt)
  outcomesSeen.add(scan.outcome)
}

/** Calls an endpoint and checks the answer against its documented type. */
const ok = {
  register: async (username: string, code = 'booth') => {
    const response = await pump(mock.api.register({ username, code, email: '', consent: false }))
    expectConforms(response, 'RegisterResponse')
    if (response.scan) expectScanRules(response.scan)
    viewTokens.set(username, response.token)
    return { ...response, scan: response.scan! }
  },
  scan: async (code: string) => {
    const scan = await pump(mock.api.scan({ code }))
    expectConforms(scan, 'ScanResult')
    expectScanRules(scan)
    return scan
  },
  me: async () => {
    const snapshot = await pump(mock.api.me())
    expectConforms(snapshot, 'PlayerSnapshot')
    return snapshot
  },
  display: async () => {
    const snapshot = await pump(mock.api.display())
    expectConforms(snapshot, 'DisplaySnapshot')
    return snapshot
  },
  setEmail: async (email: string) => {
    const profile = await pump(mock.api.setEmail({ email, consent: true }))
    expectConforms(profile, 'Profile')
    return profile
  },
  answer: async (roundId: string, seq: number, choice: number) => {
    const result = await pump(mock.api.answer(roundId, { seq, choice }))
    expectConforms(result, 'AnswerResult')
    return result
  },
  leave: async (roundId: string) => {
    const result = await pump(mock.api.leave(roundId))
    expectConforms(result, 'FightResult')
    return result
  },
}

/** Calls an endpoint that must fail, with the code and status of the Errors table. */
async function fails(promise: Promise<unknown>, code: ErrorCode) {
  const error = await pump(promise).then(
    () => null,
    (caught: unknown) => caught,
  )
  expect(error, `a ${code} error`).toBeInstanceOf(ApiError)
  const apiError = error as ApiError
  expect(apiError.code).toBe(code)
  expect(apiError.status, `status of ${code}`).toBe(errorStatuses.get(code))
  expect(problems({ code: apiError.code, message: apiError.message }, 'APIError')).toEqual([])
  expect(apiError.message).not.toBe('')
  errorsSeen.add(code)
}

function listen(hello: Hello) {
  mock.live.connect(hello, {
    onMessage(message) {
      wire.push(message)
      wireTypes.add(message.type)
      wireProblems.push(...messageProblems(message).map((problem) => `${message.type}: ${problem}`))
    },
    onStatus: () => {},
    onRejected: () => {},
  })
}

const ofType = <T extends ServerMessage['type']>(type: T) =>
  wire.filter((message): message is Extract<ServerMessage, { type: T }> => message.type === type)

/** Registers at the booth and listens like the app. */
async function registerAndListen(username: string) {
  const response = await ok.register(username)
  token = response.token
  listen({ type: 'hello', role: 'player', token })
  await settle()
  return response
}

/** Answers every question right until the fight is over. */
async function winFight(roundId: string, firstSeq = 1) {
  for (let seq = firstSeq; seq < 40 && ofType('fight.result').length === 0; seq++) {
    const choice = mock.control.correctChoice()!
    const result = await ok.answer(roundId, seq, choice)
    expect(result.outcome).toBe('correct')
  }
}

/** Answers wrong until the fight is over. */
async function loseFight(roundId: string) {
  for (let seq = 1; seq < 40 && ofType('fight.result').length === 0; seq++) {
    await ok.answer(roundId, seq, (mock.control.correctChoice()! + 1) % 4)
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  token = null
  wire = []
  wireProblems = []
  start()
})

afterEach(() => {
  expect(wireProblems, 'WebSocket messages against the contract').toEqual([])
  mock.control.dispose()
  vi.useRealTimers()
})

describe('a game seen from the outside', () => {
  it('shows the display an empty map, and the booth to a stranger', async () => {
    listen({ type: 'hello', role: 'display', token: null })
    await settle()
    const snapshot = await ok.display()
    expect(snapshot.pois.length).toBeGreaterThan(0)
    expect(snapshot.rounds).toEqual([])
    expect(ofType('display.snapshot')).toHaveLength(1)

    expect((await ok.scan('booth')).outcome).toBe('register')
    expect((await ok.scan('pycharm-hall')).outcome).toBe('go_to_booth')
  })

  it('refuses codes and names with the documented errors', async () => {
    await fails(mock.api.scan({ code: 'nonsense' }), 'invalid_code')
    await fails(mock.api.scan({ code: 'expired' }), 'code_expired')
    await fails(mock.api.register({ username: '   ', code: 'booth', email: '', consent: false }), 'invalid_username')
    await fails(mock.api.register({ username: 'x'.repeat(21), code: 'booth', email: '', consent: false }), 'invalid_username')
    await fails(mock.api.register({ username: 'ana', code: 'nonsense', email: '', consent: false }), 'invalid_code')
    await fails(mock.api.register({ username: 'ana', code: 'expired', email: '', consent: false }), 'code_expired')
    await fails(mock.api.register({ username: 'ana', code: 'pycharm-hall', email: '', consent: false }), 'not_booth_code')
    await registerAndListen('Ana')
    await fails(mock.api.register({ username: 'ANA', code: 'booth', email: '', consent: false }), 'username_taken')
  })

  it('answers a token that is not valid with unauthorized, on every endpoint that needs one', async () => {
    token = 'not-a-token'
    await fails(mock.api.me(), 'unauthorized')
    await fails(mock.api.scan({ code: 'booth' }), 'unauthorized')
    await fails(mock.api.setEmail({ email: 'ana@example.com', consent: true }), 'unauthorized')
    await fails(mock.api.answer('round-1', { seq: 1, choice: 0 }), 'unauthorized')
    await fails(mock.api.leave('round-1'), 'unauthorized')
    token = null
    await fails(mock.api.me(), 'unauthorized')
  })

  it('closes a live connection with a bad token, like 4401', async () => {
    const onRejected = vi.fn()
    mock.live.connect({ type: 'hello', role: 'player', token: 'nope' }, { onMessage: () => {}, onStatus: () => {}, onRejected })
    await settle()
    expect(onRejected).toHaveBeenCalledOnce()
  })
})

describe('a player who wins', () => {
  it('registers, joins, fights, captures the flag and gives an email', async () => {
    listen({ type: 'hello', role: 'display', token: null })
    const { scan, profile } = await registerAndListen('ana')
    expect(scan).toMatchObject({ outcome: 'joined' })
    expect(scan.round).toMatchObject({ status: 'forming', poiId: 'booth', maxFighters: 5 })
    expect(profile).toMatchObject({ username: 'ana', score: 0, emailStatus: 'none', needsEmail: false, flags: [] })

    // The same round again, then the other POI.
    expect((await ok.scan('booth')).round?.id).toBe(scan.round!.id)
    const elsewhere = await ok.scan('pycharm-hall')
    expect(elsewhere.outcome).toBe('already_fighting')
    expect(elsewhere.round?.id).toBe(scan.round!.id)
    expect((await ok.me()).round?.status).toBe('forming')

    await settle(5_000)
    const roundId = scan.round!.id
    expect(ofType('question')[0].data.question).toMatchObject({ seq: 1, difficulty: 1 })
    expect((await ok.me()).question?.seq).toBe(1)
    expect((await ok.display()).questions).toHaveLength(1)

    // The player gets each AnswerResult twice, over HTTP and as a message.
    const first = await ok.answer(roundId, 1, mock.control.correctChoice()!)
    expect(ofType('answer.result')[0].data).toEqual(first)
    await winFight(roundId, 2)

    expect(ofType('fight.result')[0].data).toMatchObject({ outcome: 'won', capture: 'captured', cancelReason: null, winnerName: null })
    expect(ofType('flag.captured')[0].data.holder?.username).toBe('ana')
    expect(ofType('round.updated').at(-1)!.data).toMatchObject({ status: 'ended', endReason: 'boss_killed', cancelReason: null })

    const snapshot = await ok.me()
    expect(snapshot.lastResult).toEqual(ofType('fight.result')[0].data)
    expect(snapshot.round).toBeNull()
    expect(snapshot.profile).toMatchObject({ score: 100, needsEmail: true })
    expect((await ok.scan('booth')).outcome).toBe('holder')

    await fails(mock.api.setEmail({ email: 'nope', consent: true }), 'invalid_email')
    await fails(mock.api.setEmail({ email: 'ana@example.com', consent: false }), 'consent_required')
    expect(await ok.setEmail('ana@example.com')).toMatchObject({ emailStatus: 'unverified', needsEmail: false })

    const display = await ok.display()
    expect(display.leaderboard.find((entry) => entry.username === 'ana')).toMatchObject({ score: 100, flagsHeld: 1 })
    expect(display.pois.find((poi) => poi.id === 'booth')?.holder?.username).toBe('ana')

    // The display hears about the fight too, and the pings keep coming.
    await settle(10_000)
    expect(ofType('ping').length).toBeGreaterThan(0)
    expect(ofType('display.snapshot').length).toBeGreaterThan(1)
    expect(ofType('feed.event').map((message) => message.data.kind)).toEqual(['player_registered', 'round_started', 'flag_captured'])
    expect(ofType('question').length).toBeGreaterThan(1)
  })

  it('refuses answers that cannot count, with the documented errors', async () => {
    const { scan } = await registerAndListen('ana')
    const roundId = scan.round!.id
    await fails(mock.api.answer(roundId, { seq: 1, choice: 0 }), 'question_closed') // still forming
    await settle(5_000)
    await fails(mock.api.answer(roundId, { seq: 7, choice: 0 }), 'question_closed')
    await fails(mock.api.answer(roundId, { seq: 1, choice: 9 }), 'invalid_choice')
    await fails(mock.api.answer(roundId, { seq: 1, choice: -1 }), 'invalid_choice')
    await fails(mock.api.answer(roundId, { seq: 1, choice: 1.5 }), 'invalid_choice')
    await fails(mock.api.answer('round-nope', { seq: 1, choice: 0 }), 'round_not_found')
    await fails(mock.api.leave('round-nope'), 'round_not_found')

    // A stranger in someone else's round is not in it.
    const stranger = await ok.register('ben')
    token = stranger.token
    await fails(mock.api.answer(roundId, { seq: 1, choice: 0 }), 'not_in_round')
    await fails(mock.api.leave(roundId), 'not_in_round')
  })

  it('counts a question that nobody answers as missed, and asks the next one', async () => {
    await registerAndListen('ana')
    await settle(5_000)
    await settle(4_000)
    expect(ofType('answer.result')[0].data).toMatchObject({ seq: 1, outcome: 'missed', choice: null, bossDamage: 0, crit: false })
    expect(ofType('question').map((message) => message.data.question.seq)).toEqual([1, 2])
  })
})

describe('a player who loses', () => {
  it('dies, loses points, and cannot fight there until the cooldown ends', async () => {
    const { scan } = await registerAndListen('ben')
    await settle(5_000)
    await loseFight(scan.round!.id)

    const result = ofType('fight.result')[0].data
    expect(result).toMatchObject({ outcome: 'died', capture: null, timeMs: null, pointsDelta: -50, score: -50 })
    expect(result.cooldownEndsAt).not.toBeNull()
    expect(ofType('round.updated').at(-1)!.data).toMatchObject({ status: 'ended', endReason: 'no_survivors' })

    await fails(mock.api.answer(scan.round!.id, { seq: 1, choice: 0 }), 'not_in_round')
    await fails(mock.api.leave(scan.round!.id), 'not_in_round')
    const cooldown = await ok.scan('booth')
    expect(cooldown).toMatchObject({ outcome: 'cooldown', round: null, retryAt: result.cooldownEndsAt })
    expect((await ok.me()).cooldowns).toEqual([{ poiId: 'booth', poiName: 'Our booth', endsAt: result.cooldownEndsAt }])

    // The cooldown is over after its time.
    await settle(900_001)
    expect((await ok.me()).cooldowns).toEqual([])
    expect((await ok.scan('booth')).outcome).toBe('joined')
  })

  it('leaves a running fight at the price of dying', async () => {
    const { scan } = await registerAndListen('cem')
    await settle(5_000)
    const result = await ok.leave(scan.round!.id)
    expect(result).toMatchObject({ outcome: 'left', capture: null, pointsDelta: -50, score: -50 })
    expect(result.cooldownEndsAt).not.toBeNull()
    expect(ofType('fight.result')[0].data).toEqual(result)
  })

  it('leaves a forming fight', async () => {
    const { scan } = await registerAndListen('dia')
    const result = await ok.leave(scan.round!.id)
    expect(result).toMatchObject({ outcome: 'left', score: 0 }) // What it costs is open; see docs/API.md
    expect((await ok.me()).round).toBeNull()
  })

  it('is told when somebody else won the round', async () => {
    mock.control.dispose()
    mock = createMockBackend({ getToken: () => token, latencyMs: 0, bots: true, random: () => 0.1, joinWindowMs: 5_000, questionTimeMs: 4_000 })
    await registerAndListen('eli')
    await settle(600_000)
    const result = ofType('fight.result').at(-1)!.data
    expect(result.outcome).toMatch(/^(beaten|died)$/)
    if (result.outcome === 'beaten') expect(result.winnerName).toMatch(/^Bot /)
    expect(ofType('round.updated').at(-1)!.data.fighters.length).toBeGreaterThan(1)
  })
})

describe('a game that is interrupted', () => {
  it.each([
    ['pause', 'pause', () => mock.control.setPaused(true)],
    ['reset-map', 'map_reset', () => mock.control.resetMap()],
    ['wipe', 'wipe', () => mock.control.wipe()],
  ] as const)('cancels the fight on %s without points or cooldown', async (_name, reason, interrupt) => {
    const { scan } = await registerAndListen('fay')
    await settle(5_000)
    interrupt()
    await settle()

    expect(ofType('fight.result')[0].data).toMatchObject({
      roundId: scan.round!.id,
      outcome: 'cancelled',
      cancelReason: reason,
      capture: null,
      timeMs: null,
      pointsDelta: 0,
      cooldownEndsAt: null,
    })
    expect(ofType('round.updated').at(-1)!.data).toMatchObject({ status: 'ended', endReason: 'cancelled', cancelReason: reason })
    if (reason === 'pause') expect(ofType('game.updated')[0].data).toMatchObject({ status: 'paused', pauseKind: 'manual', resumesAt: null })
    else expect(ofType('game.reset')[0].data).toEqual({ kind: reason === 'wipe' ? 'wipe' : 'reset_map' })
  })

  it('answers a scan during a manual pause with paused and no time to retry', async () => {
    await registerAndListen('gus')
    mock.control.setPaused(true)
    await settle()
    const scan = await ok.scan('pycharm-hall')
    expect(scan).toMatchObject({ outcome: 'paused', round: null, retryAt: null })
    expect((await ok.display()).game).toMatchObject({ status: 'paused', pauseKind: 'manual', resumesAt: null })

    mock.control.setPaused(false)
    await settle()
    expect(ofType('game.updated').at(-1)!.data.status).toBe('running')
    expect((await ok.scan('pycharm-hall')).outcome).toBe('joined')
  })
})

describe('the scan table', () => {
  it('is reached by the rules of the game, as far as the mock has them', async () => {
    // A stranger at the booth, and at another spot, before anyone has registered.
    expect((await ok.scan('booth')).outcome).toBe('register')
    expect((await ok.scan('pycharm-hall')).outcome).toBe('go_to_booth')

    // Five players fill the forming round, and the sixth finds it full.
    for (const name of ['p1', 'p2', 'p3', 'p4', 'p5']) expect((await ok.register(name)).scan?.outcome).toBe('joined')
    expect((await ok.register('p6')).scan).toMatchObject({ outcome: 'round_full', round: null })

    // Once it runs, a newcomer finds it running.
    await settle(5_000)
    expect((await ok.register('p7')).scan?.outcome).toBe('round_running')

    // The first one has the round at the booth, so any other spot is already_fighting.
    token = viewTokens.get('p1')!
    expect((await ok.scan('booth')).outcome).toBe('joined')
    expect((await ok.scan('rust-corner')).outcome).toBe('already_fighting')
    const leave = await ok.leave((await ok.scan('booth')).round!.id)
    expect(leave.outcome).toBe('left')
    expect((await ok.scan('booth')).outcome).toBe('cooldown')

    mock.control.setPaused(true)
    await settle()
    expect((await ok.scan('booth')).outcome).toBe('paused')
  })

  it('also has a code for each refusal the rules cannot reach yet', async () => {
    // The mock has no switch for these states, so it answers them to fixed codes.
    const { scan } = await registerAndListen('hal')
    await ok.leave(scan.round!.id)
    for (const [code, outcome] of Object.entries(MOCK_SCAN_SCENARIOS)) {
      expect((await ok.scan(code)).outcome, code).toBe(outcome)
    }
  })

  it('reaches every outcome of the table', () => {
    // Runs after the two above, which filled `outcomesSeen`.
    expect([...outcomesSeen].sort()).toEqual(Object.keys(scanTable).sort())
  })
})

describe('numbers that must agree', () => {
  it('give equal scores one rank on the leaderboard and on the profile', async () => {
    const a = await ok.register('twin-a')
    const b = await ok.register('twin-b')
    token = a.token
    const profileA = (await ok.me()).profile
    token = b.token
    const profileB = (await ok.me()).profile
    expect(profileA.score).toBe(profileB.score)
    expect(profileA.rank).toBe(profileB.rank)

    const board = (await ok.display()).leaderboard
    expect(board.map((entry) => entry.rank)).toEqual(board.map((_, index) => board.findIndex((other) => other.score === board[index].score) + 1))
    expect(board.find((entry) => entry.playerId === profileA.id)!.rank).toBe(profileA.rank)
    expect(board.find((entry) => entry.playerId === profileB.id)!.rank).toBe(profileB.rank)
  })

  it('count characters of a username after trimming, as people see them', async () => {
    const twenty = '😀'.repeat(20) // 20 characters, 40 UTF-16 units
    expect((await ok.register(`  ${twenty}  `)).profile.username).toBe(twenty)
    await fails(mock.api.register({ username: '😀'.repeat(21), code: 'booth', email: '', consent: false }), 'invalid_username')
  })
})

describe('what the journey covered', () => {
  it('saw every message the mock can send', () => {
    for (const type of ['player.snapshot', 'display.snapshot', 'round.updated', 'question', 'answer.result', 'fight.result', 'flag.captured', 'game.updated', 'game.reset', 'feed.event', 'ping']) {
      expect(wireTypes, type).toContain(type)
    }
  })

  it('saw the errors of the player endpoints', () => {
    const player = ['invalid_username', 'username_taken', 'invalid_code', 'code_expired', 'not_booth_code', 'invalid_email', 'consent_required', 'round_not_found', 'not_in_round', 'question_closed', 'invalid_choice', 'unauthorized']
    for (const code of player) expect(errorsSeen, code).toContain(code)
  })

  it('checked the main types', () => {
    for (const type of ['RegisterResponse', 'ScanResult', 'PlayerSnapshot', 'DisplaySnapshot', 'AnswerResult', 'FightResult', 'Profile', 'Round', 'Fighter', 'Question', 'POI', 'FlagHolder', 'Game', 'Cooldown', 'LeaderboardEntry', 'Stats', 'POIStats', 'RoundQuestion', 'APIError']) {
      expect(seen, type).toContain(type)
    }
  })
})
