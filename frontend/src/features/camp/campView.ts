/** What the Camp shows, worked out from the player's profile and the venue. */
import { bossTitle } from '../../lib/bosses.ts'
import type { PlayerStats, POI } from '../../types/index.ts'

export const CAMP_TABS = ['ranks', 'stats', 'trophies'] as const
export type CampTab = (typeof CAMP_TABS)[number]

/**
 * The tab a path opens: `/leaderboard` the ranks, `/profile` the stats, `/camp?tab=` the one it
 * names, and the trophies otherwise. A visitor without a profile has only the ranks.
 */
export function campTab(path: string, registered: boolean): CampTab {
  if (!registered) return 'ranks'
  const url = new URL(path, 'http://app.local')
  if (url.pathname === '/leaderboard') return 'ranks'
  if (url.pathname === '/profile') return 'stats'
  const asked = url.searchParams.get('tab')
  return CAMP_TABS.find((tab) => tab === asked) ?? 'trophies'
}

/** Wins over every boss together. */
export const bossesSlain = (stats: PlayerStats): number => Object.values(stats.bossWins).reduce<number>((sum, wins) => sum + (wins ?? 0), 0)

/** Right answers out of all, as a whole percentage, or a dash before the first question. */
export const accuracy = (stats: PlayerStats): string => (stats.answersTotal > 0 ? `${Math.round((stats.answersRight / stats.answersTotal) * 100)}%` : '–')

export interface StatTile {
  value: string
  label: string
  /** The ink of the number: red for kills, green for accuracy. */
  tone?: 'red' | 'green'
}

/** The tiles of "Your chronicle". */
export function statTiles(stats: PlayerStats): StatTile[] {
  return [
    { value: String(bossesSlain(stats)), label: 'bosses slain', tone: 'red' },
    { value: String(stats.flagsCaptured), label: 'flags captured' },
    { value: String(stats.flagsLost), label: 'flags stolen from you' },
    { value: accuracy(stats), label: 'quiz accuracy', tone: 'green' },
    { value: String(stats.bestStreak), label: 'best answer streak' },
    { value: String(stats.bossesFought.length), label: 'bosses faced' },
  ]
}

export interface Trophy {
  bossId: string
  name: string
  /** How often the player beat this boss. */
  slain: number
  /** Whether the player has fought it at all: a boss never faced stays a secret. */
  fought: boolean
}

/**
 * One trophy per boss in play, in the order of the venue's spots. Before the venue arrives, the
 * bosses the player has met stand in for it.
 */
export function trophies(pois: POI[] | null, stats: PlayerStats): Trophy[] {
  const ids = pois ? pois.flatMap((poi) => (poi.boss ? [poi.boss.id] : [])) : [...stats.bossesFought, ...Object.keys(stats.bossWins)]
  return [...new Set(ids)].map((bossId) => {
    const slain = stats.bossWins[bossId] ?? 0
    return { bossId, name: bossTitle(bossId), slain, fought: slain > 0 || stats.bossesFought.includes(bossId) }
  })
}

/** The trophies shelf by shelf, three to a shelf. */
export function shelves<T>(items: T[]): T[][] {
  const rows: T[][] = []
  for (let at = 0; at < items.length; at += 3) rows.push(items.slice(at, at + 3))
  return rows
}

/** "1 flag", "2 flags". */
export const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`
