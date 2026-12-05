import type { Round, UnixMs } from '../../types'

/** A length of time as m:ss, rounded down, for a clock that counts up. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** The clock above a fight: the join countdown, then the time since the start. */
export function fightClock(round: Round, serverNow: UnixMs): string {
  if (round.status === 'forming') {
    const left = Math.max(0, Math.ceil((round.startsAt - serverNow) / 1000))
    return `Starts in ${left} s`
  }
  return formatElapsed((round.endedAt ?? serverNow) - round.startsAt)
}

/** How a fight ended, in one line. */
export function resultText(round: Round): string {
  const winner = round.fighters.find((f) => f.status === 'won')
  if (winner) {
    return winner.timeMs === null
      ? `${winner.username} killed the boss!`
      : `${winner.username} killed the boss in ${(winner.timeMs / 1000).toFixed(1)} s!`
  }
  if (round.endReason === 'cancelled') return 'The fight was called off.'
  return 'The boss won this time.'
}
