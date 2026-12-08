import type {
  AnswerRequest,
  AnswerResult,
  CancelReason,
  CaptureOutcome,
  Cooldown,
  DisplaySnapshot,
  EmailRequest,
  EmailStatus,
  FeedEvent,
  FeedKind,
  Fighter,
  FightOutcome,
  FightResult,
  Game,
  Hello,
  LeaderboardEntry,
  POI,
  PlayerSnapshot,
  PlayerStats,
  Profile,
  Question,
  RegisterRequest,
  RegisterResponse,
  Round,
  ScanOutcome,
  ScanRequest,
  ScanResult,
  ScoringConfig,
  ServerMessage,
  ServerPayloads,
} from '../../types/index.ts'
import { ApiError } from '../errors.ts'
import { noStats } from '../../lib/stats.ts'
import type { ApiClient, Backend, LiveConnection, LiveHandlers } from '../types.ts'
import {
  MOCK_BOSSES,
  MOCK_BOT_NAMES,
  MOCK_COMBAT,
  MOCK_POIS,
  MOCK_RIVALS,
  MOCK_ROUNDS,
  MOCK_SCORING,
  type MockQuestion,
} from './content.ts'
import { MOCK_BOSS_QUESTIONS } from './questions.ts'

/** The few `localStorage` calls the mock needs. */
export interface MockStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface MockOptions {
  /** The token the app is using, as the real client would send it. */
  getToken: () => string | null
  /** Where the mock keeps its players so that a reload keeps them. Without it nothing is kept. */
  storage?: MockStorage | null
  /** Time of the round trip to the "server". 0 still answers asynchronously. */
  latencyMs?: number
  /** Overrides `rounds.joinWindowMs`. */
  joinWindowMs?: number
  /** Overrides `rounds.questionTimeMs`. */
  questionTimeMs?: number
  /** Whether bots join forming rounds and race the player. */
  bots?: boolean
  /** A player who exists from the start, so that the app can open signed in with this token. */
  player?: { username: string; token: string }
  /** Nothing keeps a player waiting: no cooldowns, their own flag can be fought for again, and no email is asked for. */
  unlimited?: boolean
  /** The online demo's server: a name alone registers, no email is asked for, and a tap on a spot starts a fight. */
  online?: boolean
  /** The questions of each boss, by boss id. A boss without any gets its own from `MOCK_BOSS_QUESTIONS`. */
  questions?: Record<string, MockQuestion[]>
  now?: () => number
  random?: () => number
}

/** Switches for trying the app by hand or from a test. The browser gets them as `window.bbMock`. */
export interface MockControl {
  /** Drops the player's connection; it comes back by itself after `afterMs`. */
  dropConnection(afterMs?: number): void
  /** Pauses or resumes the game. A pause cancels running fights. */
  setPaused(paused: boolean): void
  /** Clears every flag and cooldown, cancelling running fights, as the 2 hour reset does. */
  resetMap(): void
  /** Forgets all players and rounds. */
  wipe(): void
  /**
   * The server restarts: every connection drops and nothing answers for `downMs`, then the
   * players, scores, flags and cooldowns are there again (they are saved) and the rounds are
   * not: a forming or running round is forgotten. The sockets come back by themselves.
   */
  restart(options?: MockRestartOptions): void
  /**
   * The phone loses its network for `ms`: the socket drops and requests fail, and then
   * everything comes back. The server carries on, so the questions keep timing out meanwhile.
   */
  goOffline(ms: number): void
  /** The index of the right choice of the question that is open, to play a perfect fight from the console. */
  correctChoice(): number | null
  /** Stops every timer. */
  dispose(): void
}

export interface MockRestartOptions {
  /**
   * What the restart does to the fights that were running (`docs/API.md` leaves it open).
   * `false`, the default: they are forgotten, and the players find no round and no result.
   * `true`: each player gets a `cancelled` result, with no points or cooldown and no
   * `cancelReason` (the contract has none for a restart), in the snapshot's `lastResult`
   * once they reconnect.
   */
  cancelFights?: boolean
  /** How long the server is away. Default 3000. */
  downMs?: number
  /** How far the server's clock is off afterwards, as when it comes back on another machine. Default 0. */
  clockJumpMs?: number
}

export type MockBackend = Backend & { control: MockControl }

/**
 * Scan codes that always give one refusal, so that every message of the scan screen
 * can be seen without arranging the game for it. The POI ids work as codes too, and
 * follow the real rules.
 */
export const MOCK_SCAN_SCENARIOS: Record<string, ScanOutcome> = {
  'x-running': 'round_running',
  'x-full': 'round_full',
  'x-holder': 'holder',
  'x-cooldown': 'cooldown',
  'x-paused': 'paused',
  'x-closing': 'closing_soon',
  'x-unavailable': 'unavailable',
  'x-notstarted': 'not_started',
  'x-ended': 'ended',
  'x-fighting': 'already_fighting',
}

const STORAGE_KEY = 'bb.mock.players'
const MAX_FIGHTERS = 5
const FEED_LENGTH = 20
/** How soon a connection that finds the server away tries again. */
const RETRY_MS = 500
/** How often flags pay their holders, as `payEvery` on the server. */
const PAY_EVERY_MS = 10_000

/** The points per minute of a flag held this long, as `PassiveRate` in `backend/internal/game/flags.go`. */
function passiveRate(scoring: ScoringConfig, heldMs: number): number {
  const steps = Math.floor(Math.max(0, heldMs) / scoring.passiveDecayEveryMs)
  return Math.max(scoring.passivePointsPerMinute - steps * scoring.passiveDecayPoints, scoring.passiveFloorPointsPerMinute)
}

/** The whole points a flag has earned once held this long, as `passiveTotal` there. */
function passiveTotal(scoring: ScoringConfig, heldMs: number): number {
  let sum = 0
  for (let from = 0; from < heldMs; from += scoring.passiveDecayEveryMs) {
    sum += passiveRate(scoring, from) * Math.min(heldMs - from, scoring.passiveDecayEveryMs)
  }
  return Math.floor(sum / 60_000)
}

interface MockPlayer {
  id: string
  username: string
  token: string
  score: number
  email: string | null
  emailStatus: EmailStatus
  fought: boolean
  /** The flags taken, by spot. `paid` is the passive points one has already given. */
  holds: Record<string, { timeMs: number; capturedAt: number; paid?: number }>
  cooldowns: Record<string, number>
  lastResult: FightResult | null
  /** What the server counts in `profile.stats`. */
  stats: PlayerStats
  /** The online demo: the Google account the player saved with, and the tokens of later sign-ins. */
  google?: string
  extraTokens?: string[]
}

interface OpenQuestion {
  question: Question
  answerIndex: number
  timer: ReturnType<typeof setTimeout>
}

interface Human {
  playerId: string
  stacks: number
  open: OpenQuestion | null
}

interface Run {
  round: Round
  startedAt: number | null
  humans: Map<string, Human>
  timers: Set<ReturnType<typeof setTimeout>>
  seed: number
  bossName: string
}

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** A small seeded generator, so that every fighter of a round gets the same questions. */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A copy in another order. */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Stands in for the Go server: the same endpoints and messages as `docs/API.md`,
 * with the rules of `docs/features/` simplified, all in memory. Works without a
 * backend, and a test can drive its clock with fake timers.
 */
export function createMockBackend(options: MockOptions): MockBackend {
  const baseNow = options.now ?? Date.now
  // The server's clock can be moved by a restart; everything it says is stamped with it.
  let skewMs = 0
  const now = () => baseNow() + skewMs
  const random = options.random ?? Math.random
  const latencyMs = options.latencyMs ?? 120
  const withBots = options.bots ?? true
  const unlimited = options.unlimited ?? false
  const online = options.online ?? false
  const storage = options.storage ?? null
  const rounds = { ...MOCK_ROUNDS }
  if (options.joinWindowMs !== undefined) rounds.joinWindowMs = options.joinWindowMs
  if (options.questionTimeMs !== undefined) rounds.questionTimeMs = options.questionTimeMs
  const combat = MOCK_COMBAT
  const scoring = MOCK_SCORING

  let players: MockPlayer[] = []
  const holders = new Map<string, { playerId: string; username: string; timeMs: number; capturedAt: number }>()
  const runs = new Map<string, Run>()
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let nextId = 1
  /** False while the server is away or the phone has no network: requests fail and sockets cannot open. */
  let reachable = true
  let game: Game = freshGame('running')

  function freshGame(status: Game['status']): Game {
    return {
      status,
      pauseKind: status === 'paused' ? 'manual' : null,
      resumesAt: null,
      nextPeaceAt: null,
      endsAt: null,
      fightsBlockedAt: null,
      nextFlagResetAt: now() + rounds.flagResetIntervalMs,
    }
  }

  // ---- storage ----------------------------------------------------------------

  function load() {
    try {
      const raw = storage?.getItem(STORAGE_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as MockPlayer[]
      players = saved.map((player) => ({ ...player, lastResult: player.lastResult ?? null, stats: player.stats ?? noStats() }))
      for (const player of players) {
        // A spot may have been renamed or removed since this was saved.
        for (const bySpot of [player.holds, player.cooldowns]) {
          for (const poiId of Object.keys(bySpot)) if (!MOCK_POIS.some((poi) => poi.id === poiId)) delete bySpot[poiId]
        }
        for (const [poiId, hold] of Object.entries(player.holds)) {
          holders.set(poiId, { playerId: player.id, username: player.username, ...hold })
        }
        nextId = Math.max(nextId, Number(player.id.replace(/\D/g, '')) + 1)
      }
    } catch {
      players = []
    }
  }

  function save() {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(players))
    } catch {
      // The mock still works without saving.
    }
  }

  // ---- timers and delivery ----------------------------------------------------

  function later(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      fn()
    }, ms)
    timers.add(timer)
    return timer
  }

  /** Answers a request after the round trip, evaluated when it "arrives". */
  function respond<T>(fn: () => T): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      later(() => {
        if (!reachable) {
          reject(new ApiError('network', 'The server cannot be reached.'))
          return
        }
        try {
          resolve(fn())
        } catch (error) {
          reject(error)
        }
      }, latencyMs)
    })
  }

  interface Connection {
    hello: Hello
    handlers: LiveHandlers
    playerId: string | null
    open: boolean
    /** Whether the status has been told that the first message arrived. */
    announced: boolean
    /** Closed by the app: it must not come back. */
    closed: boolean
    /** Lost, and waiting to come back. */
    dropped: boolean
    ping?: ReturnType<typeof setInterval>
    /** The reconnect that is waiting, after a drop. */
    retry?: ReturnType<typeof setTimeout>
  }
  const connections = new Set<Connection>()

  function send<T extends keyof ServerPayloads>(connection: Connection, type: T, data: ServerPayloads[T]) {
    later(() => {
      if (!connection.open) return
      if (!connection.announced) {
        connection.announced = true
        connection.handlers.onStatus('open')
      }
      connection.handlers.onMessage({ type, at: now(), data } as ServerMessage)
    }, latencyMs)
  }

  function emitTo<T extends keyof ServerPayloads>(playerId: string, type: T, data: ServerPayloads[T]) {
    for (const connection of connections) {
      if (connection.playerId === playerId) send(connection, type, structuredClone(data))
    }
  }

  function emitAll<T extends keyof ServerPayloads>(type: T, data: ServerPayloads[T]) {
    for (const connection of connections) send(connection, type, structuredClone(data))
  }

  function emitToDisplays<T extends keyof ServerPayloads>(type: T, data: ServerPayloads[T]) {
    for (const connection of connections) {
      if (connection.hello.role === 'display') send(connection, type, structuredClone(data))
    }
  }

  /** Newest first, as the display's `feed` has it. */
  const feed: FeedEvent[] = []
  function pushFeed(kind: FeedKind, message: string, poiId: string | null = null, username: string | null = null) {
    const event: FeedEvent = { id: `event-${nextId++}`, at: now(), kind, message, poiId, username }
    feed.unshift(event)
    feed.length = Math.min(feed.length, FEED_LENGTH)
    emitToDisplays('feed.event', event)
  }

  /** The display redraws the map, the leaderboard and the stats from a new snapshot. */
  function refreshDisplays() {
    emitToDisplays('display.snapshot', displaySnapshot())
  }

  // ---- views ------------------------------------------------------------------

  function activeRun(poiId: string): Run | undefined {
    for (const run of runs.values()) if (run.round.poiId === poiId && run.round.status !== 'ended') return run
    return undefined
  }

  function runOf(playerId: string): Run | undefined {
    for (const run of runs.values()) {
      if (run.round.status === 'ended') continue
      const fighter = run.round.fighters.find((candidate) => candidate.playerId === playerId)
      if (fighter && (fighter.status === 'waiting' || fighter.status === 'fighting')) return run
    }
    return undefined
  }

  function poiView(poiId: string): POI {
    const seed = MOCK_POIS.find((candidate) => candidate.id === poiId)
    if (!seed) throw new ApiError('invalid_code', 'This QR code does not belong to the game.', 400)
    const holder = holders.get(poiId)
    const run = activeRun(poiId)
    return {
      id: seed.id,
      name: seed.name,
      hint: seed.hint,
      kind: seed.kind,
      boss: MOCK_BOSSES.find((boss) => boss.id === seed.bossId) ?? null,
      capturable: true,
      holder: holder
        ? {
            playerId: holder.playerId,
            username: holder.username,
            timeMs: holder.timeMs,
            capturedAt: holder.capturedAt,
            passivePointsPerMinute: passiveRate(scoring, now() - holder.capturedAt),
          }
        : null,
      capturePoints: scoring.capturePoints,
      roundStatus: run ? (run.round.status === 'forming' ? 'forming' : 'running') : 'idle',
      mapX: seed.mapX,
      mapY: seed.mapY,
    }
  }

  function rankOf(player: MockPlayer): number {
    const better = [...players, ...MOCK_RIVALS].filter((other) => other.id !== player.id && other.score > player.score)
    return better.length + 1
  }

  function profileOf(player: MockPlayer): Profile {
    return {
      id: player.id,
      username: player.username,
      score: player.score,
      rank: rankOf(player),
      emailStatus: player.emailStatus,
      needsEmail: !unlimited && !online && player.fought && player.emailStatus === 'none',
      saved: Boolean(player.google),
      flags: Object.keys(player.holds).map(poiView),
      stats: structuredClone(player.stats),
    }
  }

  function cooldownsOf(player: MockPlayer): Cooldown[] {
    return Object.entries(player.cooldowns)
      .filter(([, endsAt]) => endsAt > now())
      .map(([poiId, endsAt]) => ({ poiId, poiName: poiView(poiId).name, endsAt }))
  }

  function playerSnapshot(player: MockPlayer): PlayerSnapshot {
    const run = runOf(player.id)
    return {
      serverTime: now(),
      game: { ...game },
      profile: profileOf(player),
      cooldowns: cooldownsOf(player),
      round: run ? structuredClone(run.round) : null,
      question: run?.humans.get(player.id)?.open?.question ?? null,
      lastResult: player.lastResult,
    }
  }

  function leaderboard(): LeaderboardEntry[] {
    const entries = [
      ...players.map((player) => ({
        playerId: player.id,
        username: player.username,
        score: player.score,
        flagsHeld: Object.keys(player.holds).length,
      })),
      ...MOCK_RIVALS.map((rival) => ({ playerId: rival.id, username: rival.username, score: rival.score, flagsHeld: 0 })),
    ]
    entries.sort((a, b) => b.score - a.score)
    // Equal scores share a rank, like `Profile.rank`.
    return entries.map((entry) => ({ rank: entries.findIndex((other) => other.score === entry.score) + 1, ...entry }))
  }

  function displaySnapshot(): DisplaySnapshot {
    return {
      serverTime: now(),
      game: { ...game },
      pois: MOCK_POIS.map((poi) => poiView(poi.id)),
      rounds: [...runs.values()].filter((run) => run.round.status !== 'ended').map((run) => structuredClone(run.round)),
      questions: [...runs.values()].flatMap((run) =>
        run.round.status === 'running'
          ? [...run.humans.values()].flatMap((human) =>
              human.open ? [{ roundId: run.round.id, playerId: human.playerId, question: structuredClone(human.open.question) }] : [],
            )
          : [],
      ),
      featuredRoundId: null,
      leaderboard: leaderboard(),
      stats: {
        players: players.length,
        activeRounds: [...runs.values()].filter((run) => run.round.status !== 'ended').length,
        pois: MOCK_POIS.map((poi) => ({ poiId: poi.id, players: 0, fights: 0, captures: 0 })),
      },
      feed: structuredClone(feed),
    }
  }

  function requirePlayerById(id: string | null): MockPlayer {
    const player = players.find((candidate) => candidate.id === id)
    if (!player) throw new ApiError('unauthorized', 'Unknown player', 401)
    return player
  }

  /** The player a token is of: the one of their registration, or of a later sign-in with Google. */
  function playerWithToken(token: string): MockPlayer | undefined {
    return players.find((candidate) => candidate.token === token || candidate.extraTokens?.includes(token))
  }

  function authenticate(): MockPlayer {
    const token = options.getToken()
    const player = token ? playerWithToken(token) : undefined
    if (!player) throw new ApiError('unauthorized', 'The token is missing or not valid', 401)
    return player
  }

  // ---- fights -----------------------------------------------------------------

  function bossHealthOf(bossId: string): number {
    return combat.bossHealthByBoss[bossId] ?? combat.bossHealth
  }

  function newFighter(playerId: string, username: string, bossId: string): Fighter {
    return {
      playerId,
      username,
      status: 'waiting',
      health: combat.playerHealth,
      maxHealth: combat.playerHealth,
      bossHealth: bossHealthOf(bossId),
      bossMaxHealth: bossHealthOf(bossId),
      stacks: 0,
      timeMs: null,
    }
  }

  function runLater(run: Run, fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      run.timers.delete(timer)
      fn()
    }, ms)
    run.timers.add(timer)
    return timer
  }

  function broadcastRound(run: Run) {
    for (const playerId of run.humans.keys()) emitTo(playerId, 'round.updated', run.round)
    emitToDisplays('round.updated', run.round)
  }

  function startRun(player: MockPlayer, poiId: string): Run {
    const seed = MOCK_POIS.find((candidate) => candidate.id === poiId)!
    const createdAt = now()
    const id = `round-${nextId++}`
    const run: Run = {
      round: {
        id,
        poiId,
        bossId: seed.bossId,
        status: 'forming',
        createdAt,
        startsAt: createdAt + rounds.joinWindowMs,
        endedAt: null,
        endReason: null,
        cancelReason: null,
        maxFighters: MAX_FIGHTERS,
        fighters: [newFighter(player.id, player.username, seed.bossId)],
      },
      startedAt: null,
      humans: new Map([[player.id, { playerId: player.id, stacks: 0, open: null }]]),
      timers: new Set(),
      // The time too: the ids start over with every page load, and the questions should not.
      seed: hash(`${id}-${createdAt}`),
      bossName: MOCK_BOSSES.find((boss) => boss.id === seed.bossId)?.name ?? seed.bossId,
    }
    runs.set(id, run)
    runLater(run, () => beginRun(run), rounds.joinWindowMs)
    if (withBots) {
      const joiners = random() < 0.6 ? 1 + Math.floor(random() * 2) : 0
      for (let i = 0; i < joiners; i++) {
        runLater(run, () => addBot(run), 2_000 + random() * Math.max(rounds.joinWindowMs - 4_000, 1_000))
      }
    }
    return run
  }

  function addBot(run: Run) {
    if (run.round.status !== 'forming' || run.round.fighters.length >= MAX_FIGHTERS) return
    const name = MOCK_BOT_NAMES[run.round.fighters.length % MOCK_BOT_NAMES.length]
    run.round.fighters.push(newFighter(`bot-${run.round.id}-${run.round.fighters.length}`, name, run.round.bossId))
    broadcastRound(run)
  }

  function beginRun(run: Run) {
    if (run.round.status !== 'forming') return
    run.round.status = 'running'
    run.startedAt = now()
    for (const fighter of run.round.fighters) fighter.status = 'fighting'
    for (const human of run.humans.values()) {
      const fought = requirePlayerById(human.playerId).stats.bossesFought
      if (!fought.includes(run.round.bossId)) fought.push(run.round.bossId)
    }
    pushFeed('round_started', `A fight against ${run.bossName} began`, run.round.poiId)
    broadcastRound(run)
    for (const human of run.humans.values()) ask(run, human, 1)
    for (const fighter of run.round.fighters) {
      if (fighter.playerId.startsWith('bot-')) botTick(run, fighter)
    }
  }

  function difficultyOf(seq: number): 1 | 2 | 3 {
    return Math.min(3, 1 + Math.floor((seq - 1) / combat.questionsPerDifficulty)) as 1 | 2 | 3
  }

  /**
   * The same question and order of choices for everyone in the round. None comes twice
   * until its difficulty has run out of them.
   */
  function makeQuestion(run: Run, seq: number): { question: Question; answerIndex: number } {
    const difficulty = difficultyOf(seq)
    const bank = options.questions?.[run.round.bossId] ?? MOCK_BOSS_QUESTIONS[run.round.bossId]
    const pool = shuffled(
      bank.filter((candidate) => candidate.difficulty === difficulty),
      seeded(run.seed + difficulty * 104_729),
    )
    const firstOfDifficulty = (difficulty - 1) * combat.questionsPerDifficulty + 1
    const source = pool[(seq - firstOfDifficulty) % pool.length]
    // PyCharm's answer is always "A", as on the real server (`AnswerFirstBosses` in `backend/internal/quiz`).
    const unshuffled = [source.answer, ...source.wrong]
    const choices = run.round.bossId === 'pycharm' ? unshuffled : shuffled(unshuffled, seeded(run.seed + seq * 7919))
    const askedAt = now()
    return {
      answerIndex: choices.indexOf(source.answer),
      question: {
        seq,
        difficulty,
        prompt: source.prompt,
        code: source.code,
        choices,
        askedAt,
        deadlineAt: askedAt + rounds.questionTimeMs,
      },
    }
  }

  function ask(run: Run, human: Human, seq: number) {
    const { question, answerIndex } = makeQuestion(run, seq)
    const timer = runLater(
      run,
      () => {
        // The time is up: the question counts as missed.
        if (human.open?.question.seq === seq) settle(run, human, seq, null)
      },
      rounds.questionTimeMs,
    )
    human.open = { question, answerIndex, timer }
    emitTo(human.playerId, 'question', { roundId: run.round.id, playerId: human.playerId, question })
    emitToDisplays('question', { roundId: run.round.id, playerId: human.playerId, question })
  }

  /** Damage grows by a share of its base for every full step since the round began. */
  function escalation(run: Run): number {
    const elapsed = now() - (run.startedAt ?? now())
    return 1 + (combat.damageGrowthPercent / 100) * Math.floor(elapsed / combat.escalationStepMs)
  }

  function settle(run: Run, human: Human, seq: number, choice: number | null): AnswerResult {
    const open = human.open
    if (!open || open.question.seq !== seq) throw new ApiError('question_closed', 'That question is closed.', 409)
    clearTimeout(open.timer)
    run.timers.delete(open.timer)
    human.open = null

    const fighter = run.round.fighters.find((candidate) => candidate.playerId === human.playerId)!
    const growth = escalation(run)
    let outcome: AnswerResult['outcome']
    let bossDamage = 0
    let playerDamage = 0
    let crit = false

    if (choice === null) {
      outcome = 'missed'
      playerDamage = Math.round(combat.missedDamage * growth)
      human.stacks = 0
    } else if (choice === open.answerIndex) {
      outcome = 'correct'
      human.stacks++
      const tier = [...combat.critTiers].reverse().find((candidate) => human.stacks >= candidate.minStacks)
      crit = tier !== undefined
      bossDamage = Math.round((tier?.damage ?? combat.correctDamage) * growth)
    } else {
      outcome = 'wrong'
      playerDamage = Math.round(combat.wrongDamage * growth)
      human.stacks = 0
    }

    // Stacks count the right answers in a row of this fight.
    const stats = requirePlayerById(human.playerId).stats
    stats.answersTotal++
    if (outcome === 'correct') stats.answersRight++
    stats.bestStreak = Math.max(stats.bestStreak, human.stacks)

    fighter.bossHealth = Math.max(0, fighter.bossHealth - bossDamage)
    fighter.health = Math.max(0, fighter.health - playerDamage)
    fighter.stacks = human.stacks

    const result: AnswerResult = {
      roundId: run.round.id,
      playerId: human.playerId,
      seq,
      outcome,
      choice,
      correctChoice: open.answerIndex,
      bossDamage,
      playerDamage,
      crit,
      fighter: structuredClone(fighter),
    }
    emitTo(human.playerId, 'answer.result', result)
    emitToDisplays('answer.result', result)

    if (fighter.bossHealth <= 0) win(run, human, fighter)
    else if (fighter.health <= 0) finish(run, human, fighter, 'died')
    else ask(run, human, seq + 1)
    return result
  }

  function botTick(run: Run, bot: Fighter) {
    runLater(
      run,
      () => {
        if (run.round.status !== 'running' || bot.status !== 'fighting') return
        const growth = escalation(run)
        if (random() < 0.5) bot.bossHealth = Math.max(0, bot.bossHealth - Math.round(combat.correctDamage * growth))
        else bot.health = Math.max(0, bot.health - Math.round(combat.wrongDamage * growth))
        if (bot.bossHealth <= 0) {
          bot.status = 'won'
          bot.timeMs = now() - (run.startedAt ?? now())
          endRun(run, 'boss_killed', bot)
        } else if (bot.health <= 0) {
          bot.status = 'died'
          broadcastRound(run)
        } else {
          broadcastRound(run)
          botTick(run, bot)
        }
      },
      2_500 + random() * 1_500,
    )
  }

  /** Ends a round. Everyone still fighting loses, unless `reason` is a cancellation. */
  function endRun(run: Run, reason: 'boss_killed' | 'no_survivors' | 'cancelled', winner?: Fighter, cancel?: CancelReason) {
    if (run.round.status === 'ended') return
    for (const timer of run.timers) clearTimeout(timer)
    run.timers.clear()
    run.round.status = 'ended'
    run.round.endedAt = now()
    run.round.endReason = reason
    run.round.cancelReason = cancel ?? null

    for (const fighter of run.round.fighters) {
      if (fighter.status !== 'fighting' && fighter.status !== 'waiting') continue
      const human = run.humans.get(fighter.playerId)
      if (reason === 'cancelled') {
        fighter.status = 'cancelled'
        if (human) finish(run, human, fighter, 'cancelled', { winner, cancel })
      } else {
        fighter.status = 'beaten'
        if (human) finish(run, human, fighter, 'beaten', { winner })
      }
    }
    for (const human of run.humans.values()) {
      if (human.open) clearTimeout(human.open.timer)
      human.open = null
    }
    broadcastRound(run)
    for (const playerId of run.humans.keys()) emitSnapshot(playerId)
  }

  function emitSnapshot(playerId: string) {
    const player = players.find((candidate) => candidate.id === playerId)
    if (player) emitTo(playerId, 'player.snapshot', playerSnapshot(player))
  }

  function win(run: Run, human: Human, fighter: Fighter) {
    const timeMs = now() - (run.startedAt ?? now())
    fighter.status = 'won'
    fighter.timeMs = timeMs
    const holder = holders.get(run.round.poiId)
    const capture: CaptureOutcome = holder && holder.timeMs <= timeMs ? 'too_slow' : 'captured'
    // Only an unlimited player can win back a flag that is theirs: nobody was taken from then.
    const own = capture === 'captured' && holder?.playerId === human.playerId
    finish(run, human, fighter, 'won', { capture, timeMs, holder: own ? undefined : holder })
    if (capture === 'captured') emitAll('flag.captured', poiView(run.round.poiId))
    endRun(run, 'boss_killed', fighter)
  }

  interface FinishExtras {
    capture?: CaptureOutcome
    timeMs?: number
    holder?: { username: string; timeMs: number }
    winner?: Fighter
    cancel?: CancelReason
  }

  /** Adds what each held flag has earned since it last paid to its holder's score. Nothing while paused. */
  function payPassive() {
    if (game.status !== 'running') return
    const paid = new Set<MockPlayer>()
    for (const [poiId, holder] of holders) {
      const player = players.find((candidate) => candidate.id === holder.playerId)
      const hold = player?.holds[poiId]
      if (!player || !hold) continue
      const total = passiveTotal(scoring, now() - hold.capturedAt)
      const points = total - (hold.paid ?? 0)
      if (points <= 0) continue
      player.score += points
      hold.paid = total
      paid.add(player)
    }
    if (paid.size === 0) return
    save()
    for (const player of paid) emitSnapshot(player.id)
    refreshDisplays()
  }

  /** Takes one player out of the round, with their points and cooldown. */
  function finish(run: Run, human: Human, fighter: Fighter, outcome: FightOutcome, extras: FinishExtras = {}) {
    payPassive()
    const player = requirePlayerById(human.playerId)
    const poiId = run.round.poiId
    let pointsDelta = 0
    // A score stops at zero, so a penalty only takes what the player has.
    if (outcome === 'died' || outcome === 'left') pointsDelta = 0 - Math.min(scoring.deathPenaltyPoints, Math.max(0, player.score)) // `0 -`, so that nothing lost is 0 and not -0
    if (outcome === 'won' && extras.capture === 'captured') pointsDelta = scoring.capturePoints
    fighter.status = outcome

    // Leaving while the round is still forming is not decided in `docs/API.md`: the mock charges nothing.
    const formingLeave = outcome === 'left' && run.round.status === 'forming'
    if (formingLeave) pointsDelta = 0

    const cooldownEndsAt = unlimited || outcome === 'cancelled' || formingLeave ? null : now() + rounds.cooldownMs
    if (cooldownEndsAt !== null) player.cooldowns[poiId] = cooldownEndsAt

    if (outcome === 'won') player.stats.bossWins[run.round.bossId] = (player.stats.bossWins[run.round.bossId] ?? 0) + 1
    if (outcome === 'won' && extras.capture === 'captured') {
      player.stats.flagsCaptured++
      const previous = holders.get(poiId)
      if (previous && previous.playerId !== player.id) {
        const loser = players.find((candidate) => candidate.id === previous.playerId)
        if (loser) {
          loser.stats.flagsLost++
          delete loser.holds[poiId]
        }
      }
      const hold = { timeMs: extras.timeMs ?? 0, capturedAt: now() }
      holders.set(poiId, { playerId: player.id, username: player.username, ...hold })
      player.holds[poiId] = hold
    }
    player.score += pointsDelta
    player.fought = true

    const result: FightResult = {
      roundId: run.round.id,
      poiId,
      bossId: run.round.bossId,
      outcome,
      capture: outcome === 'won' ? (extras.capture ?? null) : null,
      cancelReason: outcome === 'cancelled' ? (extras.cancel ?? null) : null,
      timeMs: outcome === 'won' ? (extras.timeMs ?? null) : null,
      holderTimeMs: extras.holder?.timeMs ?? null,
      holderName: extras.holder?.username ?? null,
      winnerName: outcome === 'beaten' ? (extras.winner?.username ?? null) : null,
      pointsDelta,
      score: player.score,
      cooldownEndsAt,
      endedAt: now(),
    }
    player.lastResult = result
    save()
    const where = MOCK_POIS.find((candidate) => candidate.id === poiId)?.name ?? poiId
    if (outcome === 'won' && extras.capture === 'captured') pushFeed('flag_captured', `${player.username} captured the ${run.bossName} flag`, poiId, player.username)
    if (outcome === 'died') pushFeed('player_died', `${player.username} fell to ${run.bossName} at ${where}`, poiId, player.username)
    if (outcome === 'left') pushFeed('player_left', `${player.username} left the fight at ${where}`, poiId, player.username)
    refreshDisplays()
    emitTo(player.id, 'fight.result', result)
    if (outcome !== 'won' && outcome !== 'beaten' && outcome !== 'cancelled') broadcastRound(run)
    if (outcome === 'died' || outcome === 'left') {
      // The others keep fighting in a real server. The mock has no one else to wait for.
      const rest = run.round.fighters.some((candidate) => candidate.status === 'fighting' || candidate.status === 'waiting')
      if (!rest) endRun(run, 'no_survivors')
      else emitSnapshot(player.id)
    }
    return result
  }

  // ---- endpoints --------------------------------------------------------------

  function scanOutcome(player: MockPlayer | null, code: string): ScanResult {
    if (code === 'expired') throw new ApiError('code_expired', 'The code has changed since; scan again', 410)
    const scenario = MOCK_SCAN_SCENARIOS[code]
    const poiId = scenario ? 'pycharm-hall' : code
    if (!scenario && !MOCK_POIS.some((poi) => poi.id === code)) {
      throw new ApiError('invalid_code', 'Not a code of this game', 400)
    }
    const reply = (outcome: ScanOutcome, round: Round | null = null, retryAt: number | null = null): ScanResult => ({
      serverTime: now(),
      outcome,
      poi: poiView(poiId),
      round: round ? structuredClone(round) : null,
      retryAt,
    })

    if (!player) return reply(poiView(poiId).kind === 'booth' ? 'register' : 'go_to_booth')

    const own = runOf(player.id)
    if (own && own.round.poiId === poiId && !scenario) return reply('joined', own.round)
    if (own && !scenario) return reply('already_fighting', own.round)
    if (scenario === 'already_fighting') {
      return reply('already_fighting', {
        ...startingRound('back-corner'),
        fighters: [newFighter(player.id, player.username, 'intellij-idea')],
      })
    }

    if (scenario === 'not_started' || game.status === 'not_started') return reply('not_started')
    if (scenario === 'ended' || game.status === 'ended') return reply('ended')
    // A pause by hand has no end to tell; the scenario code shows the scheduled kind.
    if (scenario === 'paused') return reply('paused', null, now() + 1_800_000)
    if (game.status === 'paused') return reply('paused', null, game.resumesAt)
    if (scenario === 'closing_soon') return reply('closing_soon', null, now() + 600_000)
    if (game.fightsBlockedAt !== null && game.fightsBlockedAt <= now()) return reply('closing_soon', null, game.resumesAt)
    if (scenario === 'unavailable') return reply('unavailable')
    if (scenario === 'holder' || (!unlimited && holders.get(poiId)?.playerId === player.id)) return reply('holder')
    if (scenario === 'cooldown') return reply('cooldown', null, now() + 300_000)
    const cooldown = player.cooldowns[poiId]
    if (cooldown && cooldown > now()) return reply('cooldown', null, cooldown)

    if (scenario === 'round_running') return reply('round_running')
    if (scenario === 'round_full') return reply('round_full')
    const existing = activeRun(poiId)
    if (existing?.round.status === 'running') return reply('round_running')
    if (existing && existing.round.fighters.length >= MAX_FIGHTERS) return reply('round_full')

    let run = existing
    if (run) {
      run.round.fighters.push(newFighter(player.id, player.username, run.round.bossId))
      run.humans.set(player.id, { playerId: player.id, stacks: 0, open: null })
    } else {
      run = startRun(player, poiId)
    }
    broadcastRound(run)
    return reply('joined', run.round)
  }

  function startingRound(poiId: string): Round {
    return {
      id: 'round-elsewhere',
      poiId,
      bossId: 'intellij-idea',
      status: 'running',
      createdAt: now() - 20_000,
      startsAt: now() - 5_000,
      endedAt: null,
      endReason: null,
      cancelReason: null,
      maxFighters: MAX_FIGHTERS,
      fighters: [],
    }
  }

  function playerForRequest(): MockPlayer | null {
    return options.getToken() ? authenticate() : null
  }

  function addPlayer(username: string, token: string): MockPlayer {
    const player: MockPlayer = {
      id: `player-${nextId++}`,
      username,
      token,
      score: 0,
      email: null,
      emailStatus: 'none',
      fought: false,
      holds: {},
      cooldowns: {},
      lastResult: null,
      stats: noStats(),
    }
    players.push(player)
    save()
    return player
  }

  function register(request: RegisterRequest): RegisterResponse {
    const username = request.username.trim()
    // Characters are counted as people see them, not as UTF-16 units.
    const length = [...username].length
    if (length < 1 || length > 20) {
      throw new ApiError('invalid_username', 'Not 1 to 20 characters after trimming spaces', 400)
    }
    if (players.some((player) => player.username.toLowerCase() === username.toLowerCase())) {
      throw new ApiError('username_taken', 'Another player has the name', 409)
    }
    const code = request.code
    if (code !== '') {
      if (code === 'expired') throw new ApiError('code_expired', 'The code has changed since; scan again', 410)
      const poi = MOCK_POIS.find((candidate) => candidate.id === code)
      if (!poi) throw new ApiError('invalid_code', 'Not a code of this game', 400)
      if (poi.kind !== 'booth') throw new ApiError('not_booth_code', 'Registration needs the booth code', 403)
    }
    const email = (!code && !online) || request.email ? checkEmail(request.email, request.consent) : null

    const player = addPlayer(username, `mock-${hash(username + now())}-${Math.floor(random() * 1e9)}`)
    if (email) {
      player.email = email
      player.emailStatus = 'unverified'
      save()
    }
    pushFeed('player_registered', `${username} joined the game`, null, username)
    return { token: player.token, profile: profileOf(player), scan: code ? scanOutcome(player, code) : null }
  }

  function answer(roundId: string, request: AnswerRequest): AnswerResult {
    const player = authenticate()
    const run = runs.get(roundId)
    if (!run) throw new ApiError('round_not_found', 'No such round', 404)
    const human = run.humans.get(player.id)
    const fighter = run.round.fighters.find((candidate) => candidate.playerId === player.id)
    if (!human || !fighter || (fighter.status !== 'fighting' && fighter.status !== 'waiting')) {
      throw new ApiError('not_in_round', 'Not in the round', 409)
    }
    const open = human.open
    if (!open || open.question.seq !== request.seq || now() > open.question.deadlineAt) {
      throw new ApiError('question_closed', 'The question is not the open one, or its time is up', 409)
    }
    if (!Number.isInteger(request.choice) || request.choice < 0 || request.choice >= open.question.choices.length) {
      throw new ApiError('invalid_choice', 'Not an index into the choices', 400)
    }
    return settle(run, human, request.seq, request.choice)
  }

  function leave(roundId: string): FightResult {
    const player = authenticate()
    const run = runs.get(roundId)
    if (!run) throw new ApiError('round_not_found', 'No such round', 404)
    const human = run.humans.get(player.id)
    const fighter = run.round.fighters.find((candidate) => candidate.playerId === player.id)
    if (!human || !fighter || (fighter.status !== 'fighting' && fighter.status !== 'waiting')) {
      throw new ApiError('not_in_round', 'Not in the round', 409)
    }
    if (human.open) clearTimeout(human.open.timer)
    human.open = null
    return finish(run, human, fighter, 'left')
  }

  /** The address as it is stored, or the refusal of it. */
  function checkEmail(raw: string, consent: boolean): string {
    const email = raw.trim()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError('invalid_email', 'Not an email address', 400)
    if (!consent) throw new ApiError('consent_required', 'The player did not agree', 400)
    return email
  }

  /**
   * The Google account of a credential from the stand-in button (`mock:<account>`), as the server
   * reads a real one. The mock has no Google, so it is always on in the online demo.
   */
  function googleAccount(credential: string): string {
    if (!online) throw new ApiError('online_only', 'Only the online demo does this', 403)
    const account = credential.startsWith('mock:') ? credential.slice('mock:'.length) : ''
    if (!account) throw new ApiError('google_invalid', 'Google did not vouch for this sign-in; try again', 401)
    return account
  }

  function saveWithGoogle(credential: string): Profile {
    const account = googleAccount(credential)
    const player = authenticate()
    const owner = players.find((candidate) => candidate.google === account)
    if (owner && owner !== player) throw new ApiError('google_taken', 'This Google account already saves another player', 409)
    if (player.google && player.google !== account) throw new ApiError('already_saved', 'Already saved with another Google account', 409)
    player.google = account
    save()
    emitSnapshot(player.id)
    return profileOf(player)
  }

  function signInWithGoogle(credential: string): RegisterResponse {
    const account = googleAccount(credential)
    const player = players.find((candidate) => candidate.google === account)
    if (!player) throw new ApiError('account_not_found', 'No player is saved with this Google account', 404)
    const token = `mock-${hash(account + now())}-${Math.floor(random() * 1e9)}`
    player.extraTokens = [...(player.extraTokens ?? []), token].slice(-10)
    save()
    return { token, profile: profileOf(player), scan: null }
  }

  /** A tap on a spot, in the online demo: the scan of its code by a registered player. */
  function fight(poiId: string): ScanResult {
    if (!online) throw new ApiError('online_only', 'Only the online demo starts a fight from a tap', 403)
    const player = authenticate()
    if (!MOCK_POIS.some((poi) => poi.id === poiId)) throw new ApiError('not_found', 'There is no such spot', 404)
    return scanOutcome(player, poiId)
  }

  function setEmail(request: EmailRequest): Profile {
    const player = authenticate()
    player.email = checkEmail(request.email, request.consent)
    player.emailStatus = 'unverified'
    save()
    emitSnapshot(player.id)
    return profileOf(player)
  }

  function notMocked(): Promise<never> {
    return Promise.reject(new ApiError('internal', 'The mock does not serve this endpoint', 500))
  }

  const api: ApiClient = {
    register: (request) => respond(() => register(request)),
    scan: (request: ScanRequest) => respond(() => scanOutcome(playerForRequest(), request.code)),
    me: () => respond(() => playerSnapshot(authenticate())),
    setEmail: (request) => respond(() => setEmail(request)),
    answer: (roundId, request) => respond(() => answer(roundId, request)),
    leave: (roundId) => respond(() => leave(roundId)),
    fight: (poiId) => respond(() => fight(poiId)),
    saveWithGoogle: (request) => respond(() => saveWithGoogle(request.credential)),
    signInWithGoogle: (request) => respond(() => signInWithGoogle(request.credential)),
    display: () => respond(displaySnapshot),

    pair: notMocked,
    tablet: notMocked,
    login: notMocked,
    getConfig: notMocked,
    putConfig: notMocked,
    startGame: notMocked,
    pauseGame: notMocked,
    resumeGame: notMocked,
    resetMap: notMocked,
    wipeGame: notMocked,
    listPOIs: notMocked,
    putPOI: notMocked,
    deletePOI: notMocked,
    createPairingCode: notMocked,
    listPools: notMocked,
    getPool: notMocked,
    putPool: notMocked,
    getStats: notMocked,
    getPrizes: notMocked,
  }

  // ---- live connection --------------------------------------------------------

  function attach(connection: Connection) {
    connection.retry = undefined
    if (connection.closed) return
    if (!reachable) {
      // Still away: try again soon, as the real client does.
      connection.retry = later(() => attach(connection), RETRY_MS)
      return
    }
    if (connection.dropped) {
      connection.dropped = false
      connection.handlers.onStatus('connecting')
    }
    const { role, token } = connection.hello
    const player = role === 'player' && token ? playerWithToken(token) : undefined
    if (role === 'tablet' || (role === 'player' && !player)) {
      // A bad token closes a real connection with 4401.
      connection.handlers.onStatus('closed')
      connection.handlers.onRejected()
      return
    }
    connection.open = true
    connection.announced = false
    connection.playerId = player?.id ?? null
    connections.add(connection)
    if (player) send(connection, 'player.snapshot', playerSnapshot(player))
    else send(connection, 'display.snapshot', displaySnapshot())
    connection.ping = setInterval(() => send(connection, 'ping', {}), 10_000)
  }

  const live: Backend['live'] = {
    connect(hello: Hello, handlers: LiveHandlers): LiveConnection {
      const connection: Connection = { hello, handlers, playerId: null, open: false, announced: false, closed: false, dropped: false }
      connection.retry = later(() => attach(connection), latencyMs)
      handlers.onStatus('connecting')
      return {
        close() {
          connection.closed = true
          connection.open = false
          clearTimeout(connection.retry)
          clearInterval(connection.ping)
          connections.delete(connection)
          handlers.onStatus('closed')
        },
        wake() {
          // A phone that slept does not wait out the retry it had scheduled.
          if (connection.closed || connection.open || connection.retry === undefined || !reachable) return
          clearTimeout(connection.retry)
          timers.delete(connection.retry)
          attach(connection)
        },
      }
    },
  }

  /** Drops every socket. Each tries to come back after `afterMs`, and keeps trying while the server is away. */
  function dropAll(afterMs: number) {
    for (const connection of [...connections]) {
      connection.open = false
      connection.dropped = true
      clearInterval(connection.ping)
      connections.delete(connection)
      connection.handlers.onStatus('reconnecting')
      connection.retry = later(() => attach(connection), afterMs)
    }
  }

  let comeBack: ReturnType<typeof setTimeout> | undefined
  let awayUntil = 0
  /** Nothing answers for `ms`. A second outage inside the first only ever lengthens it. */
  function setUnreachable(ms: number) {
    const until = baseNow() + ms
    reachable = false
    if (until <= awayUntil) return
    awayUntil = until
    clearTimeout(comeBack)
    comeBack = later(() => {
      reachable = true
    }, ms)
  }

  load()
  const payer = setInterval(payPassive, PAY_EVERY_MS)
  const ready = options.player
  if (ready && !players.some((player) => player.token === ready.token)) addPlayer(ready.username, ready.token)

  const control: MockControl = {
    dropConnection(afterMs = 2_000) {
      dropAll(afterMs)
    },
    restart({ cancelFights = false, downMs = 3_000, clockJumpMs = 0 }: MockRestartOptions = {}) {
      setUnreachable(downMs)
      // The requests are answered again first; the sockets, with their back-off, come a moment later.
      dropAll(downMs + RETRY_MS)
      for (const run of [...runs.values()]) {
        // Nobody is connected, so this sends nothing: the players learn of it from the snapshot.
        if (cancelFights) endRun(run, 'cancelled')
        for (const timer of run.timers) clearTimeout(timer)
        for (const human of run.humans.values()) if (human.open) clearTimeout(human.open.timer)
      }
      runs.clear()
      skewMs += clockJumpMs
      save()
    },
    goOffline(ms) {
      setUnreachable(ms)
      dropAll(ms)
    },
    setPaused(paused) {
      if (paused) payPassive()
      else {
        // The time of the pause earns nothing.
        for (const player of players) {
          for (const hold of Object.values(player.holds)) hold.paid = passiveTotal(scoring, now() - hold.capturedAt)
        }
      }
      game = paused ? freshGame('paused') : freshGame('running')
      if (paused) for (const run of [...runs.values()]) endRun(run, 'cancelled', undefined, 'pause')
      pushFeed(paused ? 'game_paused' : 'game_resumed', paused ? 'The game is paused' : 'The game is on again')
      emitAll('game.updated', game)
      refreshDisplays()
    },
    resetMap() {
      payPassive()
      for (const run of [...runs.values()]) endRun(run, 'cancelled', undefined, 'map_reset')
      holders.clear()
      for (const player of players) {
        player.holds = {}
        player.cooldowns = {}
      }
      save()
      game = { ...game, nextFlagResetAt: now() + rounds.flagResetIntervalMs }
      pushFeed('flags_reset', 'All flags were reset')
      emitAll('game.reset', { kind: 'reset_map' })
      refreshDisplays()
      for (const player of players) emitSnapshot(player.id)
    },
    wipe() {
      for (const run of [...runs.values()]) endRun(run, 'cancelled', undefined, 'wipe')
      players = []
      holders.clear()
      save()
      feed.length = 0
      emitAll('game.reset', { kind: 'wipe' })
      refreshDisplays()
    },
    correctChoice() {
      for (const run of runs.values()) {
        for (const human of run.humans.values()) if (human.open) return human.open.answerIndex
      }
      return null
    },
    dispose() {
      clearInterval(payer)
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
      for (const run of runs.values()) {
        for (const timer of run.timers) clearTimeout(timer)
        for (const human of run.humans.values()) if (human.open) clearTimeout(human.open.timer)
      }
      for (const connection of connections) clearInterval(connection.ping)
      connections.clear()
    },
  }

  return { api, live, control }
}
