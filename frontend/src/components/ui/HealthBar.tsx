import '../../assets/ui/theme.css'
import '../../assets/ui/bars/health-bar.css'
import { classNames } from './classNames.ts'
import { healthState } from './healthState.ts'

export interface HealthBarProps {
  label: string
  value: number
  max: number
  side?: 'player' | 'boss'
  className?: string
}

export function HealthBar({ label, value, max, side = 'player', className }: HealthBarProps) {
  const health = healthState(value, max)
  // Rounded up, so a player who is barely alive never reads 0.
  const shown = Math.ceil(health.current)

  return (
    <div className={classNames('bb-health', `bb-health--${side}`, className)} data-level={health.level}>
      <div className="bb-health__header" aria-hidden="true">
        <span>{label}</span>
        <span>
          {shown} / {health.max}
        </span>
      </div>
      <div
        className="bb-health__track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={health.max}
        aria-valuenow={shown}
      >
        <div className="bb-health__fill" style={{ width: `${health.percent}%` }} />
      </div>
    </div>
  )
}
