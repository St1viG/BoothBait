import { healthState } from '../../components/ui/healthState.ts'
import { cellFills } from './meters.ts'

export const BOSS_SEGMENTS = 10

/** The boss's health: the number, and a bar cut into ten segments. */
export function BossHealth({ label, value, max }: { label: string; value: number; max: number }) {
  const health = healthState(value, max)
  // Rounded up, so a boss that is barely alive never reads 0.
  const shown = Math.ceil(health.current)

  return (
    <div className="battle-boss-health">
      <span className="battle-boss-health__value" aria-hidden="true">
        {shown} HP
      </span>
      <div
        className="battle-boss-health__bar"
        role="meter"
        aria-label={`${label} health`}
        aria-valuemin={0}
        aria-valuemax={health.max}
        aria-valuenow={shown}
      >
        {cellFills(health.current, health.max, BOSS_SEGMENTS).map((fill, index) => (
          <div className="battle-boss-health__segment" key={index}>
            <div className="battle-boss-health__fill" style={{ width: `${fill * 100}%` }} />
          </div>
        ))}
      </div>
    </div>
  )
}
