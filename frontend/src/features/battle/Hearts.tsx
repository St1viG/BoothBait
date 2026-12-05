import type { Ref } from 'react'
import { healthState } from '../../components/ui/healthState.ts'
import { cellFills } from './meters.ts'

export const HEARTS = 5
/** A heart is this many pixels wide, and empties one of its pixel columns at a time. */
const HEART_COLUMNS = 8
const HEART_PATH = 'M1 0h2v1h2V0h2v1h1v3H7v1H6v1H5v1H3V6H2V5H1V4H0V1h1z'

function Heart({ fill }: { fill: number }) {
  return (
    <svg className="battle-heart" viewBox="0 0 8 7" shapeRendering="crispEdges" aria-hidden="true" data-fill={fill}>
      <path className="battle-heart__empty" d={HEART_PATH} />
      {fill > 0 && (
        <path className="battle-heart__full" d={HEART_PATH} style={{ clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` }} />
      )}
    </svg>
  )
}

/** The player's health as five pixel hearts, each a fifth of the whole. */
export function Hearts({ label, value, max, ref }: { label: string; value: number; max: number; ref?: Ref<HTMLDivElement> }) {
  const health = healthState(value, max)
  const shown = Math.ceil(health.current)

  return (
    <div
      ref={ref}
      className="battle-hearts"
      role="meter"
      aria-label={`${label} health`}
      aria-valuemin={0}
      aria-valuemax={health.max}
      aria-valuenow={shown}
      data-level={health.level}
    >
      {cellFills(health.current, health.max, HEARTS, HEART_COLUMNS).map((fill, index) => (
        <Heart fill={fill} key={index} />
      ))}
    </div>
  )
}
