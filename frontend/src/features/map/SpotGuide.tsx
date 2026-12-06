import { useEffect, useState } from 'react'
import { Button, Panel } from '../../components/ui/index.ts'
import type { POI } from '../../types'
import { useCompass } from './compass.ts'
import { aroundWords, arrowAngle, mapAngle, mapWords } from './direction.ts'
import { loadTopHeading } from './topHeading.ts'
import './venueMap.css'

export interface SpotGuideProps {
  /** The spot the player last scanned. */
  from: POI | null
  to: POI | null
  /** Shows what the compass reads, for finding the map's `topHeading` at the venue. */
  calibrating?: boolean
}

/**
 * The way to the chosen spot: an arrow from the last scanned one. With the phone's compass it turns
 * with the player; without it, it points as the map is drawn.
 */
export function SpotGuide({ from, to, calibrating = false }: SpotGuideProps) {
  const compass = useCompass()
  const [topHeading, setTopHeading] = useState<number | null>(null)
  useEffect(() => {
    let current = true
    void loadTopHeading().then((heading) => current && setTopHeading(heading))
    return () => {
      current = false
    }
  }, [])

  const target = from && to && from.id !== to.id ? to : null
  const onMap = from && target ? mapAngle(from, target) : null
  const live = onMap !== null && topHeading !== null && compass.heading !== null ? arrowAngle(onMap, topHeading, compass.heading) : null
  const angle = live ?? onMap
  const offersCompass = calibrating || (target !== null && topHeading !== null)

  return (
    <Panel>
      <div className="app__stack">
        {from && target && angle !== null ? (
          <div className="bb-guide">
            <svg className="bb-guide__arrow" viewBox="0 0 24 24" aria-hidden="true" data-angle={Math.round(angle)} style={{ transform: `rotate(${angle}deg)` }}>
              <path d="M12 2l8 11h-5v9H9v-9H4z" fill="currentColor" />
            </svg>
            <div>
              <p className="bb-guide__way">
                <strong>{target.name}</strong> is {live === null ? `${mapWords(angle)} on the map` : aroundWords(angle)}.
              </p>
              {target.hint && <p className="bb-guide__hint">{target.hint}</p>}
              <p className="bb-guide__note">
                A straight line from {from.name}, where you last scanned.{live !== null && ' A compass can be well off indoors.'}
              </p>
            </div>
          </div>
        ) : (
          <p className="app__lead">{from ? 'Pick another spot to see which way it is.' : 'After your first scan, pick a spot to see which way it is.'}</p>
        )}
        {offersCompass && compass.status === 'off' && (
          <Button variant="secondary" block onClick={compass.start}>
            Turn the arrow with my compass
          </Button>
        )}
        {offersCompass && compass.status !== 'off' && compass.status !== 'on' && (
          <p className="app__lead" role="status">
            {compass.status === 'waiting' && 'Waiting for the compass…'}
            {compass.status === 'denied' && 'The compass was not allowed, so the arrow stays as on the map.'}
            {compass.status === 'silent' && 'This phone gives no compass reading, so the arrow stays as on the map.'}
          </p>
        )}
        {calibrating && compass.heading !== null && <p className="app__lead">Compass reading: {Math.round(compass.heading)}°</p>}
      </div>
    </Panel>
  )
}
