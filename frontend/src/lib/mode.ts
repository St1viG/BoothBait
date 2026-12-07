/**
 * The online demo (`VITE_GAME_MODE=online`, on the `online` branch): a player taps a spot to fight
 * instead of scanning its code, registers with a name alone, and never sees the scanner. The server
 * must run with `GAME_MODE=online` to match. Read at each call so that a test can stub it.
 */
export function isOnline(): boolean {
  return import.meta.env.VITE_GAME_MODE === 'online'
}
