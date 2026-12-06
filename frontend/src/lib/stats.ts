import type { PlayerStats } from '../types/index.ts'

/** The stats of a player who has not fought yet. */
export const noStats = (): PlayerStats => ({
  bossWins: {},
  bossesFought: [],
  flagsCaptured: 0,
  flagsLost: 0,
  answersRight: 0,
  answersTotal: 0,
  bestStreak: 0,
})
