import type { UnixMs } from '../../types'

/** A moment for booth staff, in the browser's time zone, for example "Sat 18:30". */
export function formatDateTime(ms: UnixMs): string {
  return new Date(ms).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })
}

/** A length of time in hours and minutes, for example "1 h 35 min". */
export function formatDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}
