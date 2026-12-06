import { useCallback, useEffect, useRef, useState } from 'react'
import { turn } from './direction.ts'

/** What the compass of this phone is doing. `silent` means it was allowed but says nothing. */
export type CompassStatus = 'off' | 'waiting' | 'on' | 'denied' | 'silent'

/** The parts of an orientation event that say where the phone faces. */
export interface Orientation {
  alpha: number | null
  absolute: boolean
  /** iPhones only: degrees clockwise from north. */
  webkitCompassHeading?: number
}

/**
 * The compass direction the top of the screen faces, or null if the event does not know north.
 * `screenAngle` is how far the screen is turned from upright.
 */
export function headingOf(event: Orientation, screenAngle = 0): number | null {
  const apple = event.webkitCompassHeading
  if (typeof apple === 'number') return apple < 0 ? null : turn(apple + screenAngle)
  // `alpha` of a relative event starts wherever the phone happened to point, so it is no compass.
  if (!event.absolute || event.alpha === null) return null
  return turn(360 - event.alpha + screenAngle)
}

/** How long a phone may take to give its first reading before the app says it has none. */
const SILENT_AFTER_MS = 3_000
/** Smaller changes are the sensor trembling. */
const STEP_DEGREES = 2

const EVENTS = ['deviceorientationabsolute', 'deviceorientation'] as const

type AskFirst = { requestPermission?: () => Promise<string> }

/** The phone's compass. It starts only when asked, because iPhones want a tap before they allow it. */
export function useCompass() {
  const [status, setStatus] = useState<CompassStatus>('off')
  const [heading, setHeading] = useState<number | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stop.current?.()
    }
  }, [])

  const listen = useCallback(() => {
    stop.current?.()
    let last: number | null = null
    const silent = setTimeout(() => setStatus('silent'), SILENT_AFTER_MS)
    const read = (event: Event) => {
      const next = headingOf(event as unknown as Orientation, screen.orientation?.angle ?? 0)
      if (next === null) return
      clearTimeout(silent)
      if (last !== null && Math.abs(((next - last + 540) % 360) - 180) < STEP_DEGREES) return
      last = next
      setHeading(next)
      setStatus('on')
    }
    for (const name of EVENTS) window.addEventListener(name, read)
    stop.current = () => {
      clearTimeout(silent)
      for (const name of EVENTS) window.removeEventListener(name, read)
    }
    setStatus('waiting')
  }, [])

  /** Call from a tap. */
  const start = useCallback(() => {
    if (typeof DeviceOrientationEvent === 'undefined') return setStatus('silent')
    const ask = (DeviceOrientationEvent as unknown as AskFirst).requestPermission
    if (!ask) return listen()
    ask.call(DeviceOrientationEvent).then(
      (answer) => {
        if (!alive.current) return
        if (answer === 'granted') listen()
        else setStatus('denied')
      },
      () => alive.current && setStatus('denied'),
    )
  }, [listen])

  return { status, heading, start }
}
