import type { GameStore } from './gameStore.ts'

/** The part of `document` the wake-up needs. */
export interface WakeDocument {
  readonly visibilityState: string
  addEventListener(type: 'visibilitychange', listener: () => void): void
  removeEventListener(type: 'visibilitychange', listener: () => void): void
}

/** The part of `window` the wake-up needs. */
export interface WakeWindow {
  addEventListener(type: 'online', listener: () => void): void
  removeEventListener(type: 'online', listener: () => void): void
}

/**
 * A phone that slept, or lost and regained its network, may hold a connection that is dead and
 * has missed whatever happened meanwhile. Tells the store when the page is visible again or the
 * network returns, so that it checks the connection and asks the server where things stand.
 * Returns the function that stops listening.
 */
export function watchWake(store: GameStore, doc: WakeDocument, win: WakeWindow): () => void {
  const wake = () => {
    if (doc.visibilityState === 'visible') store.actions.wake()
  }
  doc.addEventListener('visibilitychange', wake)
  win.addEventListener('online', wake)
  return () => {
    doc.removeEventListener('visibilitychange', wake)
    win.removeEventListener('online', wake)
  }
}
