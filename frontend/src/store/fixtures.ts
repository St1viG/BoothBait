import { noStats } from '../lib/stats.ts'
import type { AnswerResult, FightResult, Fighter, Game, POI, PlayerSnapshot, Profile, Question, Round, ScanResult } from '../types/index.ts'

// Small complete objects for tests of the store and of the screens.

export const game: Game = {
  status: 'running',
  pauseKind: null,
  resumesAt: null,
  nextPeaceAt: null,
  endsAt: null,
  fightsBlockedAt: null,
  nextFlagResetAt: null,
}

export const profile: Profile = {
  id: 'p1',
  username: 'ana',
  score: 0,
  rank: 1,
  emailStatus: 'none',
  needsEmail: false,
  saved: false,
  flags: [],
  stats: noStats(),
}

export const poi: POI = {
  id: 'pycharm-hall',
  name: 'Main hall',
  hint: '',
  kind: 'spot',
  boss: { id: 'pycharm', name: 'PyCharm' },
  capturable: true,
  holder: null,
  capturePoints: 100,
  roundStatus: 'idle',
  mapX: 0.2,
  mapY: 0.3,
}

export function fighter(overrides: Partial<Fighter> = {}): Fighter {
  return {
    playerId: 'p1',
    username: 'ana',
    status: 'fighting',
    health: 100,
    maxHealth: 100,
    bossHealth: 130,
    bossMaxHealth: 130,
    stacks: 0,
    timeMs: null,
    ...overrides,
  }
}

export function round(overrides: Partial<Round> = {}): Round {
  return {
    id: 'r1',
    poiId: 'pycharm-hall',
    bossId: 'pycharm',
    status: 'running',
    createdAt: 1_000,
    startsAt: 16_000,
    endedAt: null,
    endReason: null,
    cancelReason: null,
    maxFighters: 5,
    fighters: [fighter()],
    ...overrides,
  }
}

export function question(seq = 1): Question {
  return {
    seq,
    difficulty: 1,
    prompt: `Question ${seq}`,
    code: null,
    choices: ['a', 'b', 'c', 'd'],
    askedAt: 20_000,
    deadlineAt: 28_000,
  }
}

export function answerResult(overrides: Partial<AnswerResult> = {}): AnswerResult {
  return {
    roundId: 'r1',
    playerId: 'p1',
    seq: 1,
    outcome: 'correct',
    choice: 0,
    correctChoice: 0,
    bossDamage: 10,
    playerDamage: 0,
    crit: false,
    fighter: fighter({ bossHealth: 120, stacks: 1 }),
    ...overrides,
  }
}

export function fightResult(overrides: Partial<FightResult> = {}): FightResult {
  return {
    roundId: 'r1',
    poiId: 'pycharm-hall',
    bossId: 'pycharm',
    outcome: 'won',
    capture: 'captured',
    cancelReason: null,
    timeMs: 42_000,
    holderTimeMs: null,
    holderName: null,
    winnerName: null,
    pointsDelta: 100,
    score: 100,
    cooldownEndsAt: 900_000,
    endedAt: 60_000,
    ...overrides,
  }
}

export function scanResult(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    serverTime: 10_000,
    outcome: 'joined',
    poi,
    round: round({ status: 'forming', fighters: [fighter({ status: 'waiting' })] }),
    retryAt: null,
    ...overrides,
  }
}

export function snapshot(overrides: Partial<PlayerSnapshot> = {}): PlayerSnapshot {
  return {
    serverTime: 10_000,
    game,
    profile,
    cooldowns: [],
    round: null,
    question: null,
    lastResult: null,
    ...overrides,
  }
}
