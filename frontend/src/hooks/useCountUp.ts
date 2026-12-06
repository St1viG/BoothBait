import { useEffect, useRef, useState } from 'react'
import { REDUCED_MOTION, useMediaQuery } from './useMediaQuery.ts'

/** Starts fast and settles, so a number seems to land on its value. */
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

/** The whole number shown `progress` (0 to 1) of the way from `from` to `to`. */
export function countValue(from: number, to: number, progress: number): number {
  if (progress >= 1) return to
  return Math.round(from + (to - from) * easeOutCubic(Math.max(0, progress)))
}

/**
 * A number that counts to `value` instead of jumping to it, again each time `value` changes. With
 * `from` it also counts on the first render, from there; without it the first value is shown
 * as it is. A player who asked for less motion, and a page without animation frames (tests), get
 * `value` at once.
 */
export function useCountUp(value: number, { from, duration = 800 }: { from?: number; duration?: number } = {}): number {
  const reduced = useMediaQuery(REDUCED_MOTION)
  const animates = !reduced && typeof requestAnimationFrame === 'function'
  const [shown, setShown] = useState(() => (animates ? (from ?? value) : value))
  // What is on screen now, so a value that changes halfway counts on from there.
  const current = useRef(shown)

  useEffect(() => {
    if (!animates) return
    const start = current.current
    if (start === value) return
    let frame = 0
    let began: number | undefined
    const tick = (now: number) => {
      began ??= now
      const next = countValue(start, value, (now - began) / duration)
      current.current = next
      setShown(next)
      if (next !== value) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration, animates])

  return animates ? shown : value
}
