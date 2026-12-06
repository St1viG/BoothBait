import { formatClock, formatFightTime } from '../../lib/format.ts'
import type { FightResult } from '../../types/index.ts'
import type { LedgerRow } from './OutcomePage.tsx'

/** The rows the result has numbers for, in the order of the mockup's "Spoils of battle". */
export function spoils(result: FightResult, spot: string, cooldown: number | null): LedgerRow[] {
  const rows: LedgerRow[] = [{ label: 'Spot', value: spot }]
  if (result.timeMs !== null) rows.push({ label: 'Your fight time', value: formatFightTime(result.timeMs) })
  if (result.holderTimeMs !== null) rows.push({ label: 'Time to beat was', value: formatFightTime(result.holderTimeMs) })
  rows.push({ label: 'Your score', value: String(result.score) })
  if (cooldown !== null && cooldown > 0) rows.push({ label: 'Fight here again in', value: formatClock(cooldown) })
  return rows
}
