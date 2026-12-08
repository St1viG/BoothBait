import type { Boss, CombatConfig, RoundConfig, ScoringConfig } from '../../types/index.ts'

/** The bosses the mock offers. The ids match the sprite folders in `public/assets/sprites/bosses/`. */
export const MOCK_BOSSES: Boss[] = [
  { id: 'clion', name: 'CLion' },
  { id: 'pycharm', name: 'PyCharm' },
  { id: 'intellij-idea', name: 'IntelliJ IDEA' },
  { id: 'webstorm', name: 'WebStorm' },
]

export interface MockPoiSeed {
  id: string
  name: string
  kind: 'booth' | 'spot'
  bossId: string
  hint: string
  mapX: number
  mapY: number
}

/** A scan code in the mock is the POI's id. */
export const MOCK_POIS: MockPoiSeed[] = [
  { id: 'booth', name: 'Our booth', kind: 'booth', bossId: 'intellij-idea', hint: 'At the entrance, under the JetBrains sign', mapX: 0.5, mapY: 0.85 },
  { id: 'pycharm-hall', name: 'Main hall', kind: 'spot', bossId: 'pycharm', hint: 'Left of the main stage', mapX: 0.2, mapY: 0.3 },
  { id: 'back-corner', name: 'Back corner', kind: 'spot', bossId: 'clion', hint: 'Back right corner, by the stairs', mapX: 0.75, mapY: 0.25 },
  { id: 'web-cafe', name: 'Cafe', kind: 'spot', bossId: 'webstorm', hint: 'Next to the coffee counter', mapX: 0.8, mapY: 0.6 },
  { id: 'idea-lab', name: 'Lab', kind: 'spot', bossId: 'intellij-idea', hint: 'First floor, the room with the whiteboards', mapX: 0.15, mapY: 0.7 },
]

/** Other players on the leaderboard, so that the player's rank means something. */
export const MOCK_RIVALS = [
  { id: 'rival-ana', username: 'Ana', score: 240 },
  { id: 'rival-marko', username: 'Marko', score: 120 },
  { id: 'rival-mila', username: 'Mila', score: -30 },
]

export const MOCK_BOT_NAMES = ['Bot Boris', 'Bot Bojana', 'Bot Bane', 'Bot Biljana']

/** The defaults of `DefaultConfig()` in `backend/internal/model/config.go`, as listed in `docs/API.md`. */
export const MOCK_ROUNDS: RoundConfig = {
  joinWindowMs: 15_000,
  questionTimeMs: 8_000,
  cooldownMs: 900_000,
  fightCutoffMs: 180_000,
  flagResetIntervalMs: 7_200_000,
  qrRefreshMs: 10_000,
}

export const MOCK_COMBAT: CombatConfig = {
  playerHealth: 100,
  bossHealth: 130,
  bossHealthByBoss: {},
  correctDamage: 15,
  critTiers: [
    { minStacks: 3, damage: 25 },
    { minStacks: 6, damage: 35 },
  ],
  wrongDamage: 20,
  missedDamage: 10,
  escalationStepMs: 20_000,
  damageGrowthPercent: 25,
  questionsPerDifficulty: 4,
}

export const MOCK_SCORING: ScoringConfig = {
  capturePoints: 100,
  deathPenaltyPoints: 50,
  passivePointsPerMinute: 10,
  passiveFloorPointsPerMinute: 2,
  passiveDecayPoints: 1,
  passiveDecayEveryMs: 300_000,
}

export interface MockQuestion {
  difficulty: 1 | 2 | 3
  prompt: string
  code: string | null
  answer: string
  /** One to three, as in the question files. */
  wrong: string[]
}
