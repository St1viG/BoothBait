// A small simulation of the venue for working on the display without the backend.
// Open /display?mock=1. Fights start one after another at the POIs, bots answer
// questions, and flags change hands, with every message the server would send.
import type { LiveTransport } from '../../api/index.ts'
import type {
  DisplaySnapshot,
  FeedEvent,
  FeedKind,
  Fighter,
  Game,
  LeaderboardEntry,
  POI,
  Round,
  RoundQuestion,
  ServerMessage,
  UnixMs,
} from '../../types'

const JOIN_WINDOW_MS = 10_000
const ANSWER_EVERY_MS = 1_500
const BREAK_MS = 4_000
/** How often flags pay their holders, as `payEvery` on the server. */
const PAY_EVERY_MS = 10_000
const PLAYER_HEALTH = 100
const BOSS_HEALTH = 130

const NAMES = ['ana', 'marko_dev', 'jelena', 'stevan', 'dejan', 'mina', 'luka', 'sara']

const PROMPTS = [
  { prompt: 'What does this print?', code: 'print(len("booth"))', choices: ['5', '4', '6', 'Error'] },
  { prompt: 'Which keyword declares a Kotlin function?', code: null, choices: ['fun', 'func', 'def', 'fn'] },
  { prompt: 'What does this log?', code: 'console.log(typeof null)', choices: ['object', 'null', 'undefined', 'string'] },
  { prompt: 'Which refactoring renames a symbol everywhere?', code: null, choices: ['Rename', 'Inline', 'Move', 'Extract'] },
  { prompt: 'What does this print?', code: 'std::cout << 7 / 2;', choices: ['3', '3.5', '4', '2'] },
]

/** Deterministic random numbers, so tests see the same fights every time. */
function random(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

function makePOIs(): POI[] {
  const spot = (id: string, name: string, bossId: string, bossName: string, mapX: number, mapY: number): POI => ({
    id,
    name,
    hint: '',
    kind: 'spot',
    boss: { id: bossId, name: bossName },
    capturable: true,
    holder: null,
    capturePoints: 100,
    roundStatus: 'idle',
    mapX,
    mapY,
  })
  return [
    { ...spot('booth', 'JetBrains booth', '', '', 0.5, 0.85), kind: 'booth', boss: null, capturable: false },
    spot('clion-stage', 'Main stage', 'clion', 'CLion', 0.15, 0.2),
    spot('back-corner', 'Back corner', 'intellij-idea', 'IntelliJ IDEA', 0.82, 0.18),
    spot('pycharm-hall', 'Hall B', 'pycharm', 'PyCharm', 0.25, 0.6),
    spot('idea-lab', 'IDEA lab', 'intellij-idea', 'IntelliJ IDEA', 0.55, 0.4),
    spot('web-cafe', 'Web café', 'webstorm', 'WebStorm', 0.85, 0.65),
  ]
}

const runningGame: Game = {
  status: 'running',
  pauseKind: null,
  resumesAt: null,
  nextPeaceAt: null,
  endsAt: null,
  fightsBlockedAt: null,
  nextFlagResetAt: null,
}

export interface DisplaySim {
  snapshot(now: UnixMs): DisplaySnapshot
  /** Moves the simulation to `now` and returns the messages it sent on the way. */
  step(now: UnixMs): ServerMessage[]
}

export function createDisplaySim(seed: number, startedAt: UnixMs): DisplaySim {
  const rand = random(seed)
  const pois = makePOIs()
  const scores = new Map(NAMES.map((name, i) => [name, 400 - i * 45]))
  const feed: FeedEvent[] = []
  let eventId = 0
  let round: Round | null = null
  let roundNumber = 0
  let nextRoundAt = startedAt + 1_000
  let nextAnswerAt = 0
  let nextPayAt = startedAt + PAY_EVERY_MS
  const seqs = new Map<string, number>()
  const questions = new Map<string, RoundQuestion>()
  const game: Game = { ...runningGame, nextFlagResetAt: startedAt + 2 * 60 * 60_000 }
  const stats = { players: NAMES.length, activeRounds: 0, pois: pois.map((p) => ({ poiId: p.id, players: 0, fights: 0, captures: 0 })) }

  const pick = <T>(items: T[]): T => items[Math.floor(rand() * items.length)]

  function leaderboard(): LeaderboardEntry[] {
    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([username, score], i) => ({
        rank: i + 1,
        playerId: `p-${username}`,
        username,
        score,
        flagsHeld: pois.filter((p) => p.holder?.username === username).length,
      }))
  }

  function snapshot(now: UnixMs): DisplaySnapshot {
    return {
      serverTime: now,
      game,
      pois: pois.map((p) => ({ ...p })),
      rounds: round ? [round] : [],
      questions: [...questions.values()],
      featuredRoundId: null,
      leaderboard: leaderboard(),
      stats: { ...stats, activeRounds: round ? 1 : 0 },
      feed: [...feed],
    }
  }

  function event(now: UnixMs, kind: FeedKind, message: string, poiId: string | null, username: string | null) {
    const e: FeedEvent = { id: `e${++eventId}`, at: now, kind, message, poiId, username }
    feed.unshift(e)
    feed.splice(30)
    return { type: 'feed.event', at: now, data: e } as const
  }

  function setRoundStatus(poiId: string, status: POI['roundStatus']) {
    const poi = pois.find((p) => p.id === poiId)
    if (poi) poi.roundStatus = status
  }

  function ask(now: UnixMs, fighter: Fighter): ServerMessage {
    const seq = (seqs.get(fighter.playerId) ?? 0) + 1
    seqs.set(fighter.playerId, seq)
    const q = PROMPTS[(seq - 1) % PROMPTS.length]
    const data: RoundQuestion = {
      roundId: round!.id,
      playerId: fighter.playerId,
      question: {
        seq,
        difficulty: Math.min(3, 1 + Math.floor((seq - 1) / 4)),
        prompt: q.prompt,
        code: q.code,
        choices: q.choices,
        askedAt: now,
        deadlineAt: now + 8_000,
      },
    }
    questions.set(fighter.playerId, data)
    return { type: 'question', at: now, data }
  }

  function startForming(now: UnixMs): ServerMessage[] {
    const free = pois.filter((p) => p.boss)
    const poi = pick(free)
    roundNumber++
    const count = 1 + Math.floor(rand() * 3)
    const names = [...NAMES].sort(() => rand() - 0.5).slice(0, count)
    round = {
      id: `round-${roundNumber}`,
      poiId: poi.id,
      bossId: poi.boss!.id,
      status: 'forming',
      createdAt: now,
      startsAt: now + JOIN_WINDOW_MS,
      endedAt: null,
      endReason: null,
      cancelReason: null,
      maxFighters: 5,
      fighters: names.map((username) => ({
        playerId: `p-${username}`,
        username,
        status: 'waiting',
        health: PLAYER_HEALTH,
        maxHealth: PLAYER_HEALTH,
        bossHealth: BOSS_HEALTH,
        bossMaxHealth: BOSS_HEALTH,
        stacks: 0,
        timeMs: null,
      })),
    }
    setRoundStatus(poi.id, 'forming')
    return [
      { type: 'round.updated', at: now, data: round },
      event(now, 'round_started', `${names.join(', ')} challenged ${poi.boss!.name} at ${poi.name}`, poi.id, names[0]),
    ]
  }

  function startRunning(now: UnixMs): ServerMessage[] {
    const r = round!
    round = { ...r, status: 'running', fighters: r.fighters.map((f) => ({ ...f, status: 'fighting' })) }
    setRoundStatus(r.poiId, 'running')
    nextAnswerAt = now + ANSWER_EVERY_MS
    return [{ type: 'round.updated', at: now, data: round }, ...round.fighters.map((f) => ask(now, f))]
  }

  function answerAll(now: UnixMs): ServerMessage[] {
    const r = round!
    const out: ServerMessage[] = []
    const fighters = r.fighters.map((f) => {
      if (f.status !== 'fighting') return f
      const correct = rand() < 0.7
      const stacks = correct ? f.stacks + 1 : 0
      const crit = correct && stacks >= 3
      const bossDamage = correct ? (crit ? 15 : 10) : 0
      const playerDamage = correct ? 0 : 20
      const health = Math.max(0, f.health - playerDamage)
      const bossHealth = Math.max(0, f.bossHealth - bossDamage)
      const status: Fighter['status'] = health === 0 ? 'died' : bossHealth === 0 ? 'won' : 'fighting'
      const next: Fighter = { ...f, health, bossHealth, stacks, status, timeMs: status === 'won' ? now - r.startsAt : null }
      const seq = seqs.get(f.playerId) ?? 1
      out.push({
        type: 'answer.result',
        at: now,
        data: {
          roundId: r.id,
          playerId: f.playerId,
          seq,
          outcome: correct ? 'correct' : 'wrong',
          choice: correct ? 0 : 1,
          correctChoice: 0,
          bossDamage,
          playerDamage,
          crit,
          fighter: next,
        },
      })
      return next
    })
    round = { ...r, fighters }

    const winner = fighters.find((f) => f.status === 'won')
    const anyoneLeft = fighters.some((f) => f.status === 'fighting')
    for (const f of fighters) {
      const before = r.fighters.find((x) => x.playerId === f.playerId)
      if (f.status === 'died' && before?.status === 'fighting') {
        scores.set(f.username, (scores.get(f.username) ?? 0) - 50)
        out.push(event(now, 'player_died', `${f.username} was defeated by ${bossName(r)}`, r.poiId, f.username))
      }
    }
    if (winner || !anyoneLeft) return [...out, ...endRound(now, winner ?? null)]
    for (const f of fighters) if (f.status === 'fighting') out.push(ask(now, f))
    return out
  }

  function bossName(r: Round): string {
    return pois.find((p) => p.id === r.poiId)?.boss?.name ?? r.bossId
  }

  function endRound(now: UnixMs, winner: Fighter | null): ServerMessage[] {
    const r = round!
    const ended: Round = {
      ...r,
      status: 'ended',
      endedAt: now,
      endReason: winner ? 'boss_killed' : 'no_survivors',
      fighters: r.fighters.map((f) => (f.status === 'fighting' ? { ...f, status: 'beaten' } : f)),
    }
    round = null
    questions.clear()
    seqs.clear()
    setRoundStatus(r.poiId, 'idle')
    nextRoundAt = now + BREAK_MS
    const out: ServerMessage[] = [{ type: 'round.updated', at: now, data: ended }]
    const poiStats = stats.pois.find((p) => p.poiId === r.poiId)!
    poiStats.fights++
    if (winner) {
      const poi = pois.find((p) => p.id === r.poiId)!
      const faster = !poi.holder || winner.timeMs! < poi.holder.timeMs
      if (faster) {
        poi.holder = {
          playerId: winner.playerId,
          username: winner.username,
          timeMs: winner.timeMs!,
          capturedAt: now,
          passivePointsPerMinute: 10,
        }
        scores.set(winner.username, (scores.get(winner.username) ?? 0) + poi.capturePoints)
        poiStats.captures++
        out.push({ type: 'flag.captured', at: now, data: { ...poi } })
        out.push(event(now, 'flag_captured', `${winner.username} captured the ${bossName(r)} flag`, poi.id, winner.username))
      }
    }
    out.push({ type: 'display.snapshot', at: now, data: snapshot(now) })
    return out
  }

  function step(now: UnixMs): ServerMessage[] {
    const out: ServerMessage[] = []
    let at: UnixMs
    // Walk through every moment something was due, in order.
    for (;;) {
      if (!round) {
        if (now < nextRoundAt) break
        at = nextRoundAt
        out.push(...startForming(at))
      } else if (round.status === 'forming') {
        if (now < round.startsAt) break
        at = round.startsAt
        out.push(...startRunning(at))
      } else {
        if (now < nextAnswerAt) break
        at = nextAnswerAt
        nextAnswerAt += ANSWER_EVERY_MS
        out.push(...answerAll(at))
      }
    }
    if (now >= nextPayAt) out.push(...payPassive(now))
    return out
  }

  /** Pays every flag's holder, as the server does every 10 s, so the maps show their points rise. */
  function payPassive(now: UnixMs): ServerMessage[] {
    let paid = false
    for (; nextPayAt <= now; nextPayAt += PAY_EVERY_MS) {
      for (const poi of pois) {
        if (!poi.holder) continue
        const points = Math.round((poi.holder.passivePointsPerMinute * PAY_EVERY_MS) / 60_000)
        scores.set(poi.holder.username, (scores.get(poi.holder.username) ?? 0) + points)
        paid = true
      }
    }
    return paid ? [{ type: 'display.snapshot', at: now, data: snapshot(now) }] : []
  }

  // A few events, so the feed is not empty at the start.
  event(startedAt - 60_000, 'game_started', 'The game has started!', null, null)
  event(startedAt - 30_000, 'player_registered', 'mina joined the game', 'booth', 'mina')

  return { snapshot, step }
}

/** Stands in for the WebSocket: a snapshot after the hello, then the simulation's messages. */
export function mockDisplayTransport(seed = 1): LiveTransport {
  return {
    connect(_hello, handlers) {
      const sim = createDisplaySim(seed, Date.now())
      handlers.onStatus('open')
      handlers.onMessage({ type: 'display.snapshot', at: Date.now(), data: sim.snapshot(Date.now()) })
      const timer = setInterval(() => {
        for (const message of sim.step(Date.now())) handlers.onMessage(message)
      }, 250)
      return { close: () => clearInterval(timer), wake: () => {} }
    },
  }
}

/** The same switch as the player app: ?mock=1 on, ?mock=0 or nothing off. */
export function wantsMock(search: string): boolean {
  const value = new URLSearchParams(search).get('mock')
  return value !== null && value !== '0'
}
