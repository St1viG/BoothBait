/** Share of health, in percent, at or below which a bar warns. */
const LOW_PERCENT = 25

export interface HealthState {
  current: number
  max: number
  percent: number
  level: 'ok' | 'low' | 'empty'
}

/** Keeps a health bar sensible whatever numbers arrive, such as overkill damage. */
export function healthState(value: number, max: number): HealthState {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0
  const current = Number.isFinite(value) ? Math.min(Math.max(value, 0), safeMax) : 0
  const percent = safeMax ? (current / safeMax) * 100 : 0
  const level = current === 0 ? 'empty' : percent <= LOW_PERCENT ? 'low' : 'ok'
  return { current, max: safeMax, percent, level }
}
