/** Shows a length of time as `m:ss`, or `h:mm:ss` from an hour up. A part of a second counts as a whole one. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const ss = String(seconds).padStart(2, '0')
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`
  return `${minutes}:${ss}`
}

/** Shows a fight time, for example `42.3 s`. */
export function formatFightTime(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`
}

/** A score with its sign: `+100`, `-50`, `0`. */
export function formatPoints(points: number): string {
  if (points > 0) return `+${points}`
  if (points < 0) return `−${Math.abs(points)}`
  return '0'
}
