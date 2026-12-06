// An in-memory admin server for working on the panel without the backend.
// Open /admin?mock=1 and log in with the password "admin". FE1's mock does not
// serve the admin endpoints, so the panel has its own.
import { ApiError, type AdminApi, type DisplayApi } from '../../api/index.ts'
import type {
  AdminPOI,
  Boss,
  Config,
  DisplaySnapshot,
  Game,
  POI,
  POIRequest,
  PoolSummary,
  QuestionPool,
  Stats,
  UnixMs,
} from '../../types'
import { checkPool } from './poolCheck.ts'
import { MAX_HINT } from './poiDraft.ts'

/** What the admin panel talks to: the admin endpoints, and the display snapshot for the game state. */
export type AdminBackend = AdminApi & Pick<DisplayApi, 'display'>

/** `DefaultConfig()` of backend/internal/model/config.go, as listed in docs/API.md. */
export const DEFAULT_CONFIG: Config = {
  rounds: {
    joinWindowMs: 15_000,
    questionTimeMs: 8_000,
    cooldownMs: 900_000,
    fightCutoffMs: 180_000,
    flagResetIntervalMs: 7_200_000,
    qrRefreshMs: 10_000,
  },
  combat: {
    playerHealth: 100,
    bossHealth: 130,
    bossHealthByBoss: {},
    correctDamage: 10,
    critTiers: [
      { minStacks: 3, damage: 15 },
      { minStacks: 6, damage: 20 },
    ],
    wrongDamage: 20,
    missedDamage: 10,
    escalationStepMs: 20_000,
    damageGrowthPercent: 25,
    questionsPerDifficulty: 4,
  },
  scoring: {
    capturePoints: 100,
    deathPenaltyPoints: 50,
    passivePointsPerMinute: 10,
    passiveFloorPointsPerMinute: 2,
    passiveDecayPoints: 1,
    passiveDecayEveryMs: 300_000,
  },
  schedule: { gameEndAt: null, peaceWindows: [] },
  prizes: [],
}

export const MOCK_PASSWORD = 'admin'

const BOSSES: Boss[] = [
  { id: 'clion', name: 'CLion' },
  { id: 'rustrover', name: 'RustRover' },
  { id: 'pycharm', name: 'PyCharm' },
  { id: 'intellij-idea', name: 'IntelliJ IDEA' },
  { id: 'webstorm', name: 'WebStorm' },
]

const POI_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/

function samplePool(boss: Boss): QuestionPool {
  const question = (n: number, difficulty: number) => ({
    id: `${boss.id}-${String(n).padStart(3, '0')}`,
    difficulty,
    topic: n % 5 === 0 ? ('ide' as const) : ('language' as const),
    prompt: `Sample ${boss.name} question ${n}?`,
    code: n % 2 === 0 ? `// snippet ${n}` : null,
    answer: 'Right',
    wrong: ['Wrong A', 'Wrong B', 'Wrong C'],
  })
  return { bossId: boss.id, bossName: boss.name, questions: [1, 2, 3, 4, 5, 6].map((n) => question(n, Math.ceil(n / 2))) }
}

function summary(pool: QuestionPool): PoolSummary {
  const count = (d: number) => pool.questions.filter((q) => q.difficulty === d).length
  return { bossId: pool.bossId, bossName: pool.bossName, easy: count(1), medium: count(2), hard: count(3) }
}

const fail = (code: ConstructorParameters<typeof ApiError>[0], message: string, status: number): never => {
  throw new ApiError(code, message, status)
}

export interface MockAdminOptions {
  now?: () => UnixMs
  /** Milliseconds every answer waits, to see loading states. */
  delayMs?: number
}

/** A fresh mock admin server with a few POIs, sample pools and a not-started game. */
export function createMockAdmin({ now = Date.now, delayMs = 150 }: MockAdminOptions = {}): AdminBackend {
  let config = structuredClone(DEFAULT_CONFIG)
  let game: Game = {
    status: 'not_started',
    pauseKind: null,
    resumesAt: null,
    nextPeaceAt: null,
    endsAt: null,
    fightsBlockedAt: null,
    nextFlagResetAt: null,
  }
  const pois = new Map<string, AdminPOI>()
  const add = (poi: Omit<AdminPOI, 'tabletPaired' | 'boothUrl'>) =>
    pois.set(poi.id, {
      ...poi,
      tabletPaired: poi.id === 'pycharm-hall',
      boothUrl: poi.kind === 'booth' ? 'https://boothbait.example/scan?code=booth-code' : null,
    })
  add({ id: 'booth', hint: 'At the entrance', name: 'JetBrains booth', kind: 'booth', bossId: null, capturable: false, mapX: 0.5, mapY: 0.85 })
  add({ id: 'pycharm-hall', hint: 'Left of the main stage', name: 'Hall B', kind: 'spot', bossId: 'pycharm', capturable: true, mapX: 0.25, mapY: 0.6 })
  add({ id: 'rust-corner', hint: 'Back right corner, by the stairs', name: 'Rust corner', kind: 'spot', bossId: 'rustrover', capturable: true, mapX: 0.82, mapY: 0.18 })
  add({ id: 'web-cafe', hint: 'Next to the coffee counter', name: 'Web café', kind: 'spot', bossId: null, capturable: true, mapX: 0.85, mapY: 0.65 })
  const pools = new Map(BOSSES.map((b) => [b.id, samplePool(b)]))

  const respond = <T>(value: () => T): Promise<T> =>
    new Promise((resolve, reject) =>
      setTimeout(() => {
        try {
          resolve(structuredClone(value()))
        } catch (error) {
          reject(error)
        }
      }, delayMs),
    )

  const setGame = (from: Game['status'][], status: Game['status'], extra: Partial<Game> = {}) => {
    if (!from.includes(game.status)) fail('invalid_state', `The game is ${game.status.replace('_', ' ')}`, 409)
    game = { ...game, status, pauseKind: null, ...extra }
    if (status === 'running' && game.nextFlagResetAt === null) {
      game.nextFlagResetAt = now() + config.rounds.flagResetIntervalMs
    }
    return game
  }

  const bossName = (id: string | null) => BOSSES.find((b) => b.id === id)?.name

  const toPOI = (p: AdminPOI): POI => ({
    id: p.id,
    name: p.name,
    hint: p.hint,
    kind: p.kind,
    boss: p.bossId ? { id: p.bossId, name: bossName(p.bossId) ?? p.bossId } : null,
    capturable: p.capturable,
    holder: null,
    capturePoints: config.scoring.capturePoints,
    roundStatus: 'idle',
    mapX: p.mapX,
    mapY: p.mapY,
  })

  const stats = (): Stats => ({
    players: 23,
    activeRounds: game.status === 'running' ? 2 : 0,
    pois: [...pois.values()].map((p, i) => ({ poiId: p.id, players: 3 + i * 2, fights: i * 4, captures: i })),
  })

  return {
    login: ({ password }) =>
      respond(() =>
        password === MOCK_PASSWORD
          ? { token: 'mock-admin-token', expiresAt: now() + 8 * 60 * 60_000 }
          : fail('wrong_password', 'Wrong admin password', 401),
      ),
    getConfig: () => respond(() => config),
    putConfig: (next) =>
      respond(() => {
        config = structuredClone(next)
        return config
      }),
    startGame: () => respond(() => setGame(['not_started'], 'running')),
    pauseGame: () => respond(() => setGame(['running'], 'paused', { pauseKind: 'manual' })),
    resumeGame: () => respond(() => setGame(['paused'], 'running')),
    resetMap: () => respond(() => game),
    wipeGame: ({ confirm }) =>
      respond(() => {
        if (confirm !== 'WIPE') fail('confirmation_required', 'Send {"confirm": "WIPE"}', 400)
        game = { ...game, status: 'not_started', pauseKind: null, resumesAt: null, nextFlagResetAt: null }
        return game
      }),
    listPOIs: () => respond(() => ({ pois: [...pois.values()], bosses: BOSSES })),
    putPOI: (id, request: POIRequest) =>
      respond(() => {
        if (!POI_ID.test(id) || request.name.trim() === '') fail('invalid_poi', 'Bad id or name', 400)
        if ([...request.hint.trim()].length > MAX_HINT) fail('invalid_poi', `The hint must be at most ${MAX_HINT} characters`, 400)
        if (request.mapX < 0 || request.mapX > 1 || request.mapY < 0 || request.mapY > 1) {
          fail('invalid_poi', 'The map position must be from 0 to 1', 400)
        }
        if (request.bossId !== null && !pools.has(request.bossId)) fail('unknown_boss', 'No such boss', 400)
        const booth = [...pois.values()].find((p) => p.kind === 'booth' && p.id !== id)
        if (request.kind === 'booth' && booth) fail('booth_exists', `${booth.id} is the booth`, 409)
        const old = pois.get(id)
        const poi: AdminPOI = {
          id,
          ...request,
          hint: request.hint.trim(),
          tabletPaired: old?.tabletPaired ?? false,
          boothUrl: request.kind === 'booth' ? 'https://boothbait.example/scan?code=booth-code' : null,
        }
        pois.set(id, poi)
        return poi
      }),
    deletePOI: (id) =>
      respond(() => {
        if (!pois.delete(id)) fail('not_found', 'No such POI', 404)
      }),
    createPairingCode: (id) =>
      respond(() => {
        if (!pois.has(id)) fail('not_found', 'No such POI', 404)
        const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)])
        return { pairingCode: code.join(''), expiresAt: now() + 10 * 60_000 }
      }),
    listPools: () => respond(() => ({ pools: [...pools.values()].map(summary) })),
    getPool: (bossId) => respond(() => pools.get(bossId) ?? fail('not_found', 'No such pool', 404)),
    putPool: (bossId, pool) =>
      respond(() => {
        const { problems } = checkPool(pool, bossId)
        if (problems.length > 0) fail('invalid_pool', problems.join('; '), 400)
        pools.set(bossId, pool)
        return summary(pool)
      }),
    getStats: () => respond(stats),
    getPrizes: () =>
      respond(() => ({
        places: config.prizes.map((prize, i) => ({
          ...prize,
          winnerIds: [`p${i}`],
          standings: [
            { playerId: `p${i}`, username: ['ana', 'marko_dev', 'jelena'][i % 3], email: 'player@example.com', heldMs: 95 * 60_000 - i * 600_000 },
            { playerId: `q${i}`, username: 'luka', email: null, heldMs: 20 * 60_000 },
          ],
        })),
      })),
    display: () =>
      respond(
        (): DisplaySnapshot => ({
          serverTime: now(),
          game,
          pois: [...pois.values()].map(toPOI),
          rounds: [],
          questions: [],
          featuredRoundId: null,
          leaderboard: [],
          stats: stats(),
          feed: [],
        }),
      ),
  }
}
