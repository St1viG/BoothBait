import type { GameStore } from './gameStore.ts'

/** The part of `document` the wake-up needs. */
export interface WakeDocument {
  readonly visibilityState: string
  addEventListener(type: 'visibilitychange', listener: () => void): void
  removeEventListener(type: 'visibilitychange', listener: () => void): void
}

/** The part of `window` the wake-up needs. */
export interface WakeWindow {
  addEventListener(type: 'online' | 'offline', listener: () => void): void
  removeEventListener(type: 'online' | 'offline', listener: () => void): void
}

/**
 * A phone that slept, or lost and regained its network, may hold a connection that is dead and
 * has missed whatever happened meanwhile. Tells the store when the page is visible again, so that
 * it checks the connection, when the network goes (the connection shows as lost at once) and when
 * it returns (a new connection, and a fresh look at where things stand).
 * Returns the function that stops listening.
 */
export function watchWake(store: GameStore, doc: WakeDocument, win: WakeWindow): () => void {
  const wake = () => {
    if (doc.visibilityState === 'visible') store.actions.wake()
  }
  doc.addEventListener('visibilitychange', wake)
  const lost = () => store.actions.networkLost()
  // A hidden page reconnects when it is shown again, through `wake`.
  const back = () => {
    if (doc.visibilityState === 'visible') store.actions.networkBack()
  }
  win.addEventListener('online', back)
  win.addEventListener('offline', lost)
  return () => {
    doc.removeEventListener('visibilitychange', wake)
    win.removeEventListener('online', back)
    win.removeEventListener('offline', lost)
  }
}
