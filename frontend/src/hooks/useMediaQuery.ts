import { useSyncExternalStore } from 'react'

/** Whether a CSS media query matches right now, redrawn when it changes. False where there is no window (tests, server). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', listener)
      return () => list.removeEventListener('change', listener)
    },
    () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches,
    () => false,
  )
}

/** The player asked their phone for less motion. */
export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
/** A short phone (a small iPhone, or one with the keyboard or a browser bar in the way): the fight has to fit. */
export const SHORT_SCREEN = '(max-height: 700px)'
