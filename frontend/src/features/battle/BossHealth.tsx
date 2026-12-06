import { Logo, logoForBoss } from '../../components/logo/index.ts'
import { healthState } from '../../components/ui/healthState.ts'
import { cellFills } from './meters.ts'

export const BOSS_SEGMENTS = 10

interface BossHealthProps {
  /** The boss, whose product's logo is engraved in the plank. */
  bossId?: string
  /** The name written on the bar. */
  title: string
  /** Whose health the meter is, for screen readers. */
  label: string
  value: number
  max: number
}

/** The boss's name and health on one nailed plank: ten segments, with the name and the number written over them. */
export function BossHealth({ bossId, title, label, value, max }: BossHealthProps) {
  const health = healthState(value, max)
  // Rounded up, so a boss that is barely alive never reads 0.
  const shown = Math.ceil(health.current)
  const logo = logoForBoss(bossId)

  return (
    <div className="wood-plank battle-boss-health" data-logo={logo !== null}>
      {logo ? <Logo kind={logo} material="engraved" size={30} className="battle-boss-health__logo" /> : <span className="wood-nail" style={{ left: 6, top: 19 }} />}
      <span className="wood-nail" style={{ right: 6, top: 19 }} />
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
      {/* Beside the meter, not inside it: a meter's children are not read out. */}
      <div className="battle-boss-health__text">
        <h1 className="wood-outline battle__boss-name">{title}</h1>
        <span className="wood-outline battle-boss-health__value" aria-hidden="true">
          <span className="wood-num">{shown}</span> HP
        </span>
      </div>
    </div>
  )
}
