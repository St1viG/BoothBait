/** A short buzz on a wrong answer. */
export const BUZZ_WRONG = 60
/** Two pulses and a long one when the boss gets the player. */
export const BUZZ_DEATH = [80, 50, 80, 50, 220]

/**
 * Vibrates the phone, where the browser can (not iOS Safari). It is a hint and nothing more: it
 * is skipped with reduced motion, and a browser that refuses (it wants a tap first) is ignored.
 */
export function vibrate(pattern: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  try {
    navigator.vibrate(pattern)
  } catch {
    // Nothing to do: the screen already says what happened.
  }
}
