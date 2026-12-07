import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { snapshot } from './fixtures.ts'
import { GameContext } from './context.ts'
import type { GameActions, GameStore } from './gameStore.ts'
import { type GameState, initialState, reduce } from './state.ts'

/** A registered player whose snapshot has arrived, with `overrides` on top. For tests of screens. */
export function readyState(overrides: Partial<GameState> = {}): GameState {
  const state = reduce(initialState({ token: 'tok', ackedRoundId: null, hint: null }), {
    type: 'snapshot',
    snapshot: snapshot(),
    receivedAt: 0,
  })
  return { ...state, ...overrides }
}

const noActions: GameActions = {
  scan: () => Promise.reject(new Error('stub')),
  fight: () => Promise.reject(new Error('stub')),
  saveWithGoogle: () => Promise.resolve(),
  signInWithGoogle: () => Promise.resolve(),
  register: () => Promise.resolve(),
  answer: () => Promise.resolve(null),
  leave: () => Promise.resolve(),
  submitEmail: () => Promise.resolve(),
  acknowledgeResult: () => {},
  dismissScan: () => {},
  refresh: () => Promise.resolve(),
  skipEmail: () => {},
  wake: () => {},
  networkLost: () => {},
  networkBack: () => {},
  signOut: () => {},
  leaderboard: () => Promise.resolve([]),
  pois: () => Promise.resolve([]),
  venue: () => Promise.reject(new Error('stub')),
}

/** A store that holds one fixed state and ignores every action. */
export function stubStore(state: GameState, actions: Partial<GameActions> = {}): GameStore {
  return {
    getState: () => state,
    subscribe: () => () => {},
    actions: { ...noActions, ...actions },
    start() {},
    stop() {},
    serverNow: () => 10_000,
  }
}

/** Renders a screen to HTML as it would look for `state`. */
export function renderWithState(ui: ReactElement, state: GameState): string {
  return renderToStaticMarkup(<GameContext value={stubStore(state)}>{ui}</GameContext>)
}
