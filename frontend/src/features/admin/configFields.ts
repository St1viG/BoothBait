// Describes the number settings of Config, so one form can show them all in
// units people think in (seconds, minutes) while the API speaks milliseconds.
import type { Config } from '../../types'

export type Unit = 'count' | 'points' | 'percent' | 's' | 'min' | 'h'

const MS_PER: Record<Unit, number> = { count: 1, points: 1, percent: 1, s: 1000, min: 60_000, h: 3_600_000 }

export const UNIT_LABELS: Record<Unit, string> = {
  count: '',
  points: 'points',
  percent: '%',
  s: 'seconds',
  min: 'minutes',
  h: 'hours',
}

type NumberKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T]

export type ConfigField =
  | { section: 'rounds'; key: NumberKeys<Config['rounds']>; label: string; unit: Unit; min: number; help?: string }
  | { section: 'combat'; key: NumberKeys<Config['combat']>; label: string; unit: Unit; min: number; help?: string }
  | { section: 'scoring'; key: NumberKeys<Config['scoring']>; label: string; unit: Unit; min: number; help?: string }

export const CONFIG_SECTIONS = [
  { id: 'rounds', title: 'Rounds' },
  { id: 'combat', title: 'Combat' },
  { id: 'scoring', title: 'Points' },
] as const

export const CONFIG_FIELDS: ConfigField[] = [
  { section: 'rounds', key: 'joinWindowMs', label: 'Join window', unit: 's', min: 1, help: 'How long others can join after the first scan' },
  { section: 'rounds', key: 'questionTimeMs', label: 'Time per question', unit: 's', min: 1 },
  { section: 'rounds', key: 'cooldownMs', label: 'Cooldown at a POI', unit: 'min', min: 0, help: 'After a player is out of a round' },
  { section: 'rounds', key: 'fightCutoffMs', label: 'No new fights before a break', unit: 'min', min: 0, help: '0 turns the cutoff off' },
  { section: 'rounds', key: 'flagResetIntervalMs', label: 'Flag reset every', unit: 'h', min: 0.25 },
  { section: 'rounds', key: 'qrRefreshMs', label: 'QR code refresh', unit: 's', min: 2 },
  { section: 'combat', key: 'playerHealth', label: 'Player health', unit: 'count', min: 1 },
  { section: 'combat', key: 'bossHealth', label: 'Boss health', unit: 'count', min: 1, help: 'For bosses without their own value below' },
  { section: 'combat', key: 'correctDamage', label: 'Damage of a correct answer', unit: 'count', min: 1 },
  { section: 'combat', key: 'wrongDamage', label: 'Damage of a wrong answer', unit: 'count', min: 0 },
  { section: 'combat', key: 'missedDamage', label: 'Damage of a missed question', unit: 'count', min: 0 },
  { section: 'combat', key: 'escalationStepMs', label: 'Damage grows every', unit: 's', min: 1 },
  { section: 'combat', key: 'damageGrowthPercent', label: 'Damage growth per step', unit: 'percent', min: 0 },
  { section: 'combat', key: 'questionsPerDifficulty', label: 'Questions per difficulty', unit: 'count', min: 1 },
  { section: 'scoring', key: 'capturePoints', label: 'Capturing a flag', unit: 'points', min: 0 },
  { section: 'scoring', key: 'deathPenaltyPoints', label: 'Dying or leaving costs', unit: 'points', min: 0 },
  { section: 'scoring', key: 'passivePointsPerMinute', label: 'Held flag earns per minute', unit: 'points', min: 0 },
  { section: 'scoring', key: 'passiveFloorPointsPerMinute', label: 'Lowest rate per minute', unit: 'points', min: 0 },
  { section: 'scoring', key: 'passiveDecayPoints', label: 'Rate drops by', unit: 'points', min: 0 },
  { section: 'scoring', key: 'passiveDecayEveryMs', label: 'Rate drops every', unit: 'min', min: 1 },
]

/** A field's value in its unit, for the form. */
export function readField(config: Config, field: ConfigField): number {
  const section = config[field.section] as unknown as Record<string, number>
  return section[field.key] / MS_PER[field.unit]
}

/** The config with one field set from a value in its unit. */
export function writeField(config: Config, field: ConfigField, value: number): Config {
  const raw = Math.round(value * MS_PER[field.unit])
  return { ...config, [field.section]: { ...config[field.section], [field.key]: raw } }
}

/** Mistakes the form can catch before the server does. Empty when there are none. */
export function configProblems(config: Config): string[] {
  const problems: string[] = []
  for (const field of CONFIG_FIELDS) {
    const value = readField(config, field)
    if (!Number.isFinite(value)) problems.push(`${field.label}: enter a number`)
    else if (value < field.min) problems.push(`${field.label}: at least ${field.min}`)
  }
  const { scoring, combat, schedule, prizes } = config
  if (scoring.passiveFloorPointsPerMinute > scoring.passivePointsPerMinute) {
    problems.push('Lowest rate per minute: not above what a held flag earns at first')
  }
  combat.critTiers.forEach((tier, i) => {
    if (tier.minStacks < 1 || tier.damage < 1) problems.push(`Crit ${i + 1}: stacks and damage of at least 1`)
    const previous = combat.critTiers[i - 1]
    if (previous && tier.minStacks <= previous.minStacks) problems.push(`Crit ${i + 1}: needs more stacks than crit ${i}`)
  })
  for (const [bossId, health] of Object.entries(combat.bossHealthByBoss)) {
    if (health === undefined || health < 1) problems.push(`Health of ${bossId}: at least 1`)
  }
  schedule.peaceWindows.forEach((w, i) => {
    if (!(w.endAt > w.startAt)) problems.push(`Time of peace ${i + 1}: must end after it starts`)
  })
  const places = prizes.map((p) => p.place)
  if (new Set(places).size !== places.length) problems.push('Prizes: each place only once')
  prizes.forEach((p) => {
    if (p.place < 1) problems.push(`Prize "${p.name}": place of at least 1`)
    if (p.name.trim() === '') problems.push(`Prize for place ${p.place}: give it a name`)
  })
  return problems
}

/** A Unix time as the value of an `<input type="datetime-local">`, in the browser's time zone. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** The Unix time of a `datetime-local` value, or null if it is empty or broken. */
export function fromLocalInput(value: string): number | null {
  if (!value) return null
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? null : ms
}
