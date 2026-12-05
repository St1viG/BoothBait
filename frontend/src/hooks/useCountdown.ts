import { useServerNow } from '../store/index.ts'

/**
 * Milliseconds left until `targetAt`, by the server's clock, or null without a target.
 * It reaches 0 and stays there. Redrawn every `intervalMs`.
 */
export function useCountdown(targetAt: number | null, intervalMs = 250): number | null {
  const now = useServerNow(intervalMs)
  return targetAt === null ? null : Math.max(0, targetAt - now)
}
