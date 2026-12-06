// Fake server messages for working on the tablet without the backend.
// Open /tablet?mock=1 for a looping round, or ?mock=<scenario> for a fixed state.
import type { Fighter, Game, POI, Round, ServerMessage, TabletSnapshot, UnixMs } from '../../types'
import type { LiveTransport } from '../../api/index.ts'

export const MOCK_SCENARIOS = ['cycle', 'not_started', 'paused', 'peace', 'ended', 'no_boss', 'closing_soon', 'full'] as const
export type MockScenario = (typeof MOCK_SCENARIOS)[number]

const CYCLE_MS = 60_000
const FORMING_AT = 10_000
const RUNNING_AT = 25_000
const ENDED_AT = 50_000
const QR_REFRESH_MS = 10_000
const JOINS: [number, string][] = [
  [11_000, 'ana'],
  [14_000, 'marko_dev'],
  [18_000, 'jelena'],
]

const runningGame: Game = {
  status: 'running',
  pauseKind: null,
  resumesAt: null,
  nextPeaceAt: null,
  endsAt: null,
  fightsBlockedAt: null,
  nextFlagResetAt: null,
}

function basePOI(): POI {
  return {
    id: 'pycharm-corner',
    name: 'PyCharm corner',
    hint: '',
    kind: 'spot',
    boss: { id: 'pycharm', name: 'PyCharm' },
    capturable: true,
    holder: null,
    capturePoints: 100,
    roundStatus: 'idle',
    mapX: 0.3,
    mapY: 0.6,
  }
}

function fighter(username: string, health: number, bossHealth: number, stacks: number): Fighter {
  return {
    playerId: `p-${username}`,
    username,
    status: 'fighting',
    health,
    maxHealth: 100,
    bossHealth,
    bossMaxHealth: 130,
    stacks,
    timeMs: null,
  }
}

function qr(now: UnixMs) {
  const slot = Math.floor(now / QR_REFRESH_MS)
  return { url: `https://boothbait.example/scan?code=mock-${slot}`, expiresAt: (slot + 1) * QR_REFRESH_MS }
}

/** The snapshot of a scenario at a moment, given when the mock started. */
export function mockSnapshot(scenario: MockScenario, startedAt: UnixMs, now: UnixMs): TabletSnapshot {
  const poi = basePOI()
  const snapshot: TabletSnapshot = { serverTime: now, game: runningGame, poi, round: null, qr: qr(now) }

  switch (scenario) {
    case 'not_started':
      return { ...snapshot, game: { ...runningGame, status: 'not_started' }, qr: null }
    case 'paused':
      return { ...snapshot, game: { ...runningGame, status: 'paused', pauseKind: 'manual' }, qr: null }
    case 'peace':
      return {
        ...snapshot,
        game: { ...runningGame, status: 'paused', pauseKind: 'scheduled', resumesAt: startedAt + 20 * 60_000 },
        qr: null,
      }
    case 'ended':
      return { ...snapshot, game: { ...runningGame, status: 'ended' }, qr: null }
    case 'no_boss':
      return { ...snapshot, poi: { ...poi, boss: null }, qr: null }
    case 'closing_soon':
      return { ...snapshot, game: { ...runningGame, fightsBlockedAt: startedAt }, qr: null }
    case 'full': {
      const names = ['ana', 'marko_dev', 'jelena', 'stevan', 'dejan']
      const round = formingRound(startedAt, startedAt + 15_000, names)
      return { ...snapshot, poi: { ...poi, roundStatus: 'forming' }, round, qr: null }
    }
    case 'cycle':
      return cycleSnapshot(snapshot, now - startedAt, now)
  }
}

function formingRound(createdAt: UnixMs, startsAt: UnixMs, names: string[]): Round {
  return {
    id: `round-${createdAt}`,
    poiId: 'pycharm-corner',
    bossId: 'pycharm',
    status: 'forming',
    createdAt,
    startsAt,
    endedAt: null,
    endReason: null,
    cancelReason: null,
    maxFighters: 5,
    fighters: names.map((name) => ({ ...fighter(name, 100, 130, 0), status: 'waiting' })),
  }
}

function cycleSnapshot(snapshot: TabletSnapshot, elapsed: number, now: UnixMs): TabletSnapshot {
  const lap = Math.floor(elapsed / CYCLE_MS)
  const t = elapsed % CYCLE_MS
  const lapStart = now - t
  // From the second lap on, the winner of the last one holds the flag.
  const poi: POI =
    lap > 0
      ? {
          ...snapshot.poi,
          holder: {
            playerId: 'p-ana',
            username: 'ana',
            timeMs: 21_400,
            capturedAt: lapStart,
            passivePointsPerMinute: 10,
          },
        }
      : snapshot.poi

  if (t < FORMING_AT || t >= ENDED_AT) return { ...snapshot, poi }

  const names = JOINS.filter(([at]) => t >= at).map(([, name]) => name)
  const round = formingRound(lapStart + FORMING_AT, lapStart + RUNNING_AT, names)
  if (t < RUNNING_AT) return { ...snapshot, poi: { ...poi, roundStatus: 'forming' }, round }

  // Running: everyone loses health at their own pace, and one player dies.
  const progress = (t - RUNNING_AT) / (ENDED_AT - RUNNING_AT)
  const fighters = round.fighters.map((f, i) => {
    const bossHealth = Math.max(0, Math.round(130 * (1 - progress * (0.9 - i * 0.2))))
    const health = Math.max(0, Math.round(100 - progress * (30 + i * 40)))
    return {
      ...fighter(f.username, health, bossHealth, Math.floor(progress * 8) % (4 + i)),
      status: health === 0 ? ('died' as const) : ('fighting' as const),
    }
  })
  return {
    ...snapshot,
    poi: { ...poi, roundStatus: 'running' },
    round: { ...round, status: 'running', fighters },
    qr: null,
  }
}

/** Stands in for the WebSocket: sends a fresh snapshot every half second, as the server does on each change. */
export function mockTransport(scenario: MockScenario): LiveTransport {
  return {
    connect(_hello, handlers) {
      const startedAt = Date.now()
      const send = () => {
        const now = Date.now()
        const message: ServerMessage = { type: 'tablet.snapshot', at: now, data: mockSnapshot(scenario, startedAt, now) }
        handlers.onMessage(message)
      }
      handlers.onStatus('open')
      send()
      const timer = setInterval(send, 500)
      return {
        close: () => clearInterval(timer),
        wake: () => {},
      }
    },
  }
}

export function parseMockScenario(search: string): MockScenario | null {
  const value = new URLSearchParams(search).get('mock')
  // The same switch as the player app: ?mock=1 on, ?mock=0 or nothing off.
  if (value === null || value === '0') return null
  return (MOCK_SCENARIOS as readonly string[]).includes(value) ? (value as MockScenario) : 'cycle'
}
