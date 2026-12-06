/** What the booth's screen shows, worked out from the venue's snapshot. */
import type { POI, POIRoundStatus, Round, ServerMessage } from '../../types/index.ts'

/**
 * Whether a fight is on at the spot, read from the snapshot's rounds: they follow every live
 * message and hold only rounds forming or running, while a spot's own `roundStatus` changes only
 * with the next snapshot.
 */
export function fightAt(poiId: string, rounds: Round[]): POIRoundStatus {
  let status: POIRoundStatus = 'idle'
  for (const round of rounds) {
    if (round.poiId !== poiId) continue
    if (round.status === 'running') return 'running'
    if (round.status === 'forming') status = 'forming'
  }
  return status
}

/** An arcade's place names: 1st, 2nd, 3rd, 4th, ... 11th, 12th, 13th, ... 21st. */
export function placeName(rank: number): string {
  const tens = rank % 100
  if (tens >= 11 && tens <= 13) return rank + 'th'
  if (rank % 10 === 1) return rank + 'st'
  if (rank % 10 === 2) return rank + 'nd'
  if (rank % 10 === 3) return rank + 'rd'
  return rank + 'th'
}

/**
 * How full a player's bar is: their score against the leader's, never below a sliver, so a player
 * at zero still shows one.
 */
export function barShare(score: number, top: number): number {
  if (top <= 0) return 0.04
  return Math.max(0.04, Math.min(1, score / top))
}

/** Bosses with a drawn head (`icon.png`). RustRover has no art yet. */
const HEADS = ['intellij-idea', 'webstorm', 'pycharm', 'clion']

/** The bosses of the venue that have a head to show beside the title, each once, in the venue's order. */
export function bossesOnShow(pois: POI[]): string[] {
  const ids: string[] = []
  for (const poi of pois) {
    const id = poi.boss ? poi.boss.id : null
    if (id !== null && HEADS.includes(id) && !ids.includes(id)) ids.push(id)
  }
  return ids
}

/** Sparks rising from the bottom of the screen: where each starts, how long it takes, and its head start. */
export const EMBERS = [
  { x: 4, time: 9, delay: 0 },
  { x: 11, time: 12, delay: -4 },
  { x: 19, time: 10, delay: -7 },
  { x: 27, time: 13, delay: -2 },
  { x: 36, time: 11, delay: -9 },
  { x: 45, time: 9, delay: -5 },
  { x: 53, time: 12, delay: -1 },
  { x: 62, time: 10, delay: -8 },
  { x: 70, time: 13, delay: -3 },
  { x: 78, time: 11, delay: -6 },
  { x: 86, time: 9, delay: -10 },
  { x: 94, time: 12, delay: -4 },
]

/**
 * Whether a live message changes the leaderboard without the server sending a new snapshot. The
 * server refreshes the screens when a fight ends, not when someone registers, so a newcomer would
 * wait for the next fight to show on the board; the screen fetches the snapshot itself instead.
 */
export function needsFreshBoard(message: ServerMessage): boolean {
  return message.type === 'feed.event' && message.data.kind === 'player_registered'
}
