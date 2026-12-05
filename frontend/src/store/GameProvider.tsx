import { type ReactNode, useEffect } from 'react'
import { GameContext } from './context.ts'
import type { GameStore } from './gameStore.ts'
import { watchWake } from './wake.ts'

/** Gives the screens the game store, and keeps its connection alive while the app is open. */
export function GameProvider({ store, children }: { store: GameStore; children: ReactNode }) {
  useEffect(() => {
    store.start()
    const unwatch = watchWake(store, document, window)
    return () => {
      unwatch()
      store.stop()
    }
  }, [store])

  return <GameContext value={store}>{children}</GameContext>
}
