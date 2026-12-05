import { type ReactNode, useEffect } from 'react'
import { GameContext } from './context.ts'
import type { GameStore } from './gameStore.ts'

/** Gives the screens the game store, and keeps its connection alive while the app is open. */
export function GameProvider({ store, children }: { store: GameStore; children: ReactNode }) {
  useEffect(() => {
    store.start()
    // A phone that slept, or lost and regained its network, may hold a connection that is dead.
    const wake = () => {
      if (document.visibilityState === 'visible') store.actions.wake()
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      store.stop()
    }
  }, [store])

  return <GameContext value={store}>{children}</GameContext>
}
