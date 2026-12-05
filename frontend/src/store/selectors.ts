import type { Cooldown, Fighter, Round } from '../types/index.ts'
import { fighterOf, type GameState, isInRound } from './state.ts'

/** The round the player is fighting in or waiting to fight in. Null once they are out of it. */
export function selectActiveRound(state: GameState): Round | null {
  return isInRound(state.round, state.profile?.id) ? state.round : null
}

/**
 * Whether the player is out of their round but the server's result has not reached the app yet.
 * The result follows within moments; until it does, the fight screen should not give way to the
 * profile. A round the player never had a fighter in does not count.
 */
export function selectAwaitingResult(state: GameState): boolean {
  if (!state.round || state.result || state.round.id === state.ackedRoundId) return false
  const me = state.profile?.id
  return fighterOf(state.round, me) !== null && !isInRound(state.round, me)
}

/** The player's own fighter in the round they are in. */
export function selectMyFighter(state: GameState): Fighter | null {
  return fighterOf(state.round, state.profile?.id)
}

/** Cooldowns that have not run out at the given server time. */
export function selectActiveCooldowns(state: GameState, serverNow: number): Cooldown[] {
  return state.cooldowns.filter((cooldown) => cooldown.endsAt > serverNow)
}

/**
 * The name of a POI, as far as the app has seen it: in the last scan or in a cooldown.
 * A round and a result carry only the id, so the id is the fallback.
 */
export function selectSpotName(state: GameState, poiId: string | undefined): string {
  if (!poiId) return ''
  if (state.scan?.result.poi.id === poiId) return state.scan.result.poi.name
  return state.cooldowns.find((cooldown) => cooldown.poiId === poiId)?.poiName ?? poiId
}
