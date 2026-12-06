/** The little "+N" that rises from a flag when its holder's score goes up. */
import { useEffect, useRef, useState } from 'react'
import type { DisplaySnapshot } from '../../types/index.ts'

/** What of the venue the ticks are worked out from. */
export type TickSource = Pick<DisplaySnapshot, 'pois' | 'leaderboard'>

/** How long a tick shows, matching its animation in `flagTicks.css`. */
export const TICK_MS = 1800

/** One "+N" by a spot's flag. `key` is new for every tick, so its animation runs once. */
export interface FlagTick {
  key: number
  poiId: string
  points: number
}

/** Shares `total` out by `weights` in whole points, the remainders going to the largest fractions. */
function share(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0)
  const exact = weights.map((weight) => (sum > 0 ? (total * weight) / sum : total / weights.length))
  const parts = exact.map(Math.floor)
  let left = total - parts.reduce((a, b) => a + b, 0)
  const order = exact.map((value, index) => ({ index, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest)
  for (const { index } of order) {
    if (left <= 0) break
    parts[index]! += 1
    left -= 1
  }
  return parts
}

/**
 * The points each flag brought its holder between two snapshots, by spot. A holder's gain goes to
 * the flags they took since `before`, the capture points, or else to the flags they kept, shared by
 * what each earns a minute. Holders off the ranked part of the leaderboard, and losses, show nothing.
 */
export function flagGains(before: TickSource, after: TickSource): Map<string, number> {
  const gains = new Map<string, number>()
  const scoreBefore = new Map(before.leaderboard.map((entry) => [entry.playerId, entry.score]))
  const heldBefore = new Set(before.pois.flatMap((poi) => (poi.holder ? [`${poi.id} ${poi.holder.playerId}`] : [])))

  for (const entry of after.leaderboard) {
    const previous = scoreBefore.get(entry.playerId)
    if (previous === undefined || entry.score <= previous) continue
    const held = after.pois.filter((poi) => poi.holder?.playerId === entry.playerId)
    if (held.length === 0) continue
    const taken = held.filter((poi) => !heldBefore.has(`${poi.id} ${entry.playerId}`))
    const targets = taken.length > 0 ? taken : held
    const parts = share(
      entry.score - previous,
      targets.map((poi) => (taken.length > 0 ? 1 : (poi.holder?.passivePointsPerMinute ?? 0))),
    )
    targets.forEach((poi, index) => {
      if (parts[index]! > 0) gains.set(poi.id, parts[index]!)
    })
  }
  return gains
}

/** The ticks showing now, from comparing each snapshot of the venue with the one before. */
export function useFlagTicks(venue: TickSource | null): FlagTick[] {
  const before = useRef<TickSource | null>(null)
  const nextKey = useRef(0)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const [ticks, setTicks] = useState<FlagTick[]>([])

  useEffect(() => {
    if (!venue) return
    const gains = before.current ? flagGains(before.current, venue) : new Map<string, number>()
    before.current = venue
    if (gains.size === 0) return
    const born = [...gains].map(([poiId, points]) => ({ key: nextKey.current++, poiId, points }))
    const keys = new Set(born.map((tick) => tick.key))
    setTicks((shown) => [...shown, ...born])
    // A new snapshot may come before the tick is gone, so its timer outlives this effect.
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      setTicks((shown) => shown.filter((tick) => !keys.has(tick.key)))
    }, TICK_MS)
    timers.current.add(timer)
  }, [venue])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  return ticks
}
