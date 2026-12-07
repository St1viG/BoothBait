import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { poi } from '../../store/fixtures.ts'
import type { LeaderboardEntry, POI } from '../../types/index.ts'
import { FlagTicks } from './FlagTicks.tsx'
import { flagGains, type TickSource } from './flagTicks.ts'

const spot = (id: string, holderId: string | null = null, rate = 10): POI => ({
  ...poi,
  id,
  holder: holderId ? { playerId: holderId, username: holderId, timeMs: 1, capturedAt: 0, passivePointsPerMinute: rate } : null,
})
const ranked = (scores: Record<string, number>): LeaderboardEntry[] =>
  Object.entries(scores).map(([playerId, score], index) => ({ rank: index + 1, playerId, username: playerId, score, flagsHeld: 0 }))
const venue = (pois: POI[], scores: Record<string, number>): TickSource => ({ pois, leaderboard: ranked(scores) })
const gains = (before: TickSource, after: TickSource) => Object.fromEntries(flagGains(before, after))

describe('the points a flag brings its holder', () => {
  it('shows a holder’s passive points by the flag they kept', () => {
    const pois = [spot('a', 'ana'), spot('b')]
    expect(gains(venue(pois, { ana: 100 }), venue(pois, { ana: 102 }))).toEqual({ a: 2 })
  })

  it('shares them out between the holder’s flags by what each earns a minute', () => {
    const pois = [spot('a', 'ana', 10), spot('b', 'ana', 2)]
    expect(gains(venue(pois, { ana: 100 }), venue(pois, { ana: 106 }))).toEqual({ a: 5, b: 1 })
  })

  it('puts the capture points on the flag just taken', () => {
    const before = venue([spot('a', 'ana'), spot('b', 'bo')], { ana: 100, bo: 50 })
    const after = venue([spot('a', 'ana'), spot('b', 'ana')], { ana: 202, bo: 51 })
    // bo's last passive points came as the flag left them: no flag to show them by.
    expect(gains(before, after)).toEqual({ b: 102 })
  })

  it('shows nothing for losses, unchanged scores or a player off the leaderboard', () => {
    const pois = [spot('a', 'ana'), spot('b', 'bo'), spot('c', 'cy')]
    expect(gains(venue(pois, { ana: 100, bo: 50 }), venue(pois, { ana: 50, bo: 50, cy: 30 }))).toEqual({})
  })
})

describe('the ticks on the map', () => {
  it('rise beside the one spot’s flag, one for each gain still showing', () => {
    const ticks = [
      { key: 1, poiId: 'a', points: 2 },
      { key: 2, poiId: 'b', points: 100 },
      { key: 3, poiId: 'a', points: 3 },
    ]
    const html = renderToStaticMarkup(<FlagTicks ticks={ticks} poiId="a" />)
    expect(html).toBe('<span class="flag-tick" aria-hidden="true">+2</span><span class="flag-tick" aria-hidden="true">+3</span>')
  })
})
