import { useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { GameContext } from './context.ts'
import type { GameActions, GameStore } from './gameStore.ts'
import type { GameState } from './state.ts'

export function useGameStore(): GameStore {
  const store = useContext(GameContext)
  if (!store) throw new Error('useGameStore needs a GameProvider above it')
  return store
}

/** Reads a part of the game state. The selector must return the same value for the same state. */
export function useGame<T>(select: (state: GameState) => T): T {
  const store = useGameStore()
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.getState()),
    () => select(store.getState()),
  )
}

/** The whole game state. Re-renders on every change, so use `useGame` with a selector in small components. */
export function useGameState(): GameState {
  return useGame((state) => state)
}

export function useGameActions(): GameActions {
  return useGameStore().actions
}

/**
 * The server's clock, refreshed every `intervalMs`. Countdowns should be drawn from
 * it rather than from `Date.now()`, because a phone's clock can be minutes off.
 */
export function useServerNow(intervalMs = 250): number {
  const store = useGameStore()
  const [now, setNow] = useState(() => store.serverNow())
  useEffect(() => {
    const timer = setInterval(() => setNow(store.serverNow()), intervalMs)
    return () => clearInterval(timer)
  }, [store, intervalMs])
  return now
}
