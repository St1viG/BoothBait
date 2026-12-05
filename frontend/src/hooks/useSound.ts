import { useEffect, useRef, useSyncExternalStore } from 'react'
import { isMuted, playSound, setMuted, subscribeSound } from '../lib/sound.ts'

/** Whether sound is muted, and a way to flip it. Redrawn when it changes, from any screen. */
export function useMuted(): [muted: boolean, toggle: () => void] {
  const muted = useSyncExternalStore(subscribeSound, isMuted, () => false)
  return [muted, () => setMuted(!isMuted())]
}

/**
 * A tick each time the whole seconds left drop, while 1 to `lastSeconds` are left. The first value
 * seen does not tick, so a screen that opens late in a countdown stays quiet until the next second.
 * A new `scope` (the next question) starts over, so one question's last second is not compared with the next one's first.
 */
export function useTickSound(secondsLeft: number | null, lastSeconds: number, enabled = true, scope: string | number = 0): void {
  const previous = useRef<{ scope: string | number; seconds: number | null }>({ scope, seconds: null })
  useEffect(() => {
    const before = previous.current.scope === scope ? previous.current.seconds : null
    previous.current = { scope, seconds: secondsLeft }
    if (!enabled || secondsLeft === null || before === null || secondsLeft === before) return
    if (secondsLeft >= 1 && secondsLeft <= lastSeconds) playSound('tick')
  }, [secondsLeft, lastSeconds, enabled, scope])
}
