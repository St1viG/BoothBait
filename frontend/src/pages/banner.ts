import type { Connection, GameState } from '../store/index.ts'

export interface Banner {
  text: string
  /** A connection problem comes and goes in the middle of a fight, so it floats over the page instead of pushing it down. */
  floating: boolean
}

// Constants, so that `useGame(pickBanner)` sees the same value for the same state.
const PAUSED: Banner = { text: 'The game is paused. No fights until it resumes.', floating: false }
const ENDED: Banner = { text: 'The game is over. Thanks for playing!', floating: false }
const NOT_STARTED: Banner = { text: 'The game has not started yet.', floating: false }
const OFFLINE: Banner = { text: 'Connection lost. Reconnecting; a running fight does not wait for you.', floating: true }

const LOST: Connection[] = ['reconnecting', 'closed']

/** The notice to show above the screen, if the game or the connection is in a state that explains why nothing works. */
export function pickBanner(state: Pick<GameState, 'game' | 'connection' | 'token' | 'boot'>): Banner | null {
  const status = state.game?.status
  if (status === 'paused') return PAUSED
  if (status === 'ended') return ENDED
  if (status === 'not_started') return NOT_STARTED
  if (state.token !== null && state.boot === 'ready' && LOST.includes(state.connection)) return OFFLINE
  return null
}
