import { type GameState, selectActiveRound, selectAwaitingResult } from '../store/index.ts'
import type { Route } from './router.ts'
import { googleEnabled } from '../lib/google/google.ts'
import { isOnline } from '../lib/mode.ts'

/** What the player is looking at. Each name is one screen of the app. */
export type Screen =
  | { name: 'loading' }
  | { name: 'offline' }
  | { name: 'finishing' }
  | { name: 'result' }
  | { name: 'scan-entry'; code: string | null }
  | { name: 'join' }
  | { name: 'battle' }
  | { name: 'register' }
  | { name: 'scan' }
  | { name: 'menu' }
  | { name: 'hub' }
  | { name: 'dungeons' }
  | { name: 'camp' }
  | { name: 'map' }
  | { name: 'how-to-play' }
  | { name: 'scanner' }
  | { name: 'email' }
  | { name: 'save' }

export interface ScreenOptions {
  /** The player pressed "Later" on the email prompt, or on the online demo's prompt to save the account. */
  emailSkipped: boolean
}

/**
 * Chooses the screen from the game state, with the URL deciding whether a scanned link
 * is still to be handled and which page of the title menu is open. The first that applies wins:
 *
 * 1. waiting for the server, or unable to reach it
 * 2. a scanned link that has not been sent to the server yet: the player has moved
 *    on, so it comes before a result they left on their screen
 * 3. a fight result the player has not seen, or one that is on its way
 * 4. a round the player is in: the join countdown, or the fight
 * 5. the scanner, if the player opened it: they are looking for their next code; or the
 *    registration form, for someone without a name who opened its link
 * 6. the answer to a scan: the booth's registration, or a refusal
 * 7. the email prompt after the first fight
 * 8. the page the path names: the hub, the dungeons, the map, the rules, or the Camp (also
 *    behind `/leaderboard` and `/profile`)
 * 9. the title menu
 */
export function pickScreen(state: GameState, route: Route, options: ScreenOptions): Screen {
  if (state.boot === 'loading') return { name: 'loading' }
  if (state.boot === 'offline') return { name: 'offline' }
  if (route.name === 'scan') return { name: 'scan-entry', code: route.code }
  if (state.result) return { name: 'result' }
  // Out of the round, and the result is a moment away: do not flash the profile in between.
  if (selectAwaitingResult(state)) return { name: 'finishing' }

  const round = selectActiveRound(state)
  if (round) return { name: round.status === 'forming' ? 'join' : 'battle' }

  if (route.name === 'scanner') return { name: 'scanner' }
  if (route.name === 'register') return { name: state.profile ? 'menu' : 'register' }

  const outcome = state.scan?.result.outcome
  if (outcome === 'register') return { name: 'register' }
  if (outcome && outcome !== 'joined' && outcome !== 'already_fighting') return { name: 'scan' }

  // The online demo asks for no email. It offers to save the account with Google after the first fight instead.
  if (state.profile?.needsEmail && !options.emailSkipped && !isOnline()) return { name: 'email' }
  if (offersSave(state, options)) return { name: 'save' }
  // The leaderboard and the profile are tabs of the Camp, which reads its tab from the path.
  if (route.name === 'profile' || route.name === 'leaderboard') return { name: 'camp' }
  if (route.name === 'home') return { name: 'menu' }
  return { name: route.name }
}

/**
 * What `useScreenFocus` watches. A screen whose code is still downloading counts as a screen
 * of its own, so focus is moved again to the real one when it arrives.
 */
export function focusKey(screen: Screen, pending: boolean): string {
  return pending ? `${screen.name}:pending` : screen.name
}

/** The online demo offers a guest to save their account once they have fought, until they save it or say later. */
function offersSave(state: GameState, options: ScreenOptions): boolean {
  const profile = state.profile
  return !!profile && !profile.saved && !options.emailSkipped && profile.stats.bossesFought.length > 0 && googleEnabled()
}

