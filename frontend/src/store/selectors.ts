import type { Cooldown, Fighter, Round } from '../types/index.ts'
import { fighterOf, type GameState, isInRound } from './state.ts'

/** The round the player is fighting in or waiting to fight in. Null once they are out of it. */
export function selectActiveRound(state: GameState): Round | null {
  return isInRound(state.round, state.profile?.id) ? state.round : null
}

/** The player's own fighter in the round they are in. */
export function selectMyFighter(state: GameState): Fighter | null {
  return fighterOf(state.round, state.profile?.id)
}

/** Cooldowns that have not run out at the given server time. */
export function selectActiveCooldowns(state: GameState, serverNow: number): Cooldown[] {
  return state.cooldowns.filter((cooldown) => cooldown.endsAt > serverNow)
}
