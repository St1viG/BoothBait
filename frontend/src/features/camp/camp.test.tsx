import { describe, expect, it } from 'vitest'
import { noStats } from '../../lib/stats.ts'
import { poi, profile } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import type { DisplaySnapshot, LeaderboardEntry, PlayerStats, POI } from '../../types/index.ts'
import { accuracy, bossesSlain, campTab, shelves, statTiles, trophies } from './campView.ts'
import { CampScreen } from './CampScreen.tsx'
import { Chronicle } from './Chronicle.tsx'
import { cardRankLine, headsLine } from './flexCard.ts'
import { Ranks } from './Ranks.tsx'
import { TrophyShelf } from './TrophyShelf.tsx'

const stats = (overrides: Partial<PlayerStats> = {}): PlayerStats => ({ ...noStats(), ...overrides })
const spot = (id: string, boss: string | null): POI => ({ ...poi, id, boss: boss ? { id: boss, name: boss } : null })

describe('campTab', () => {
  it('opens the ranks for the leaderboard, the stats for the profile, and the named tab of the Camp', () => {
    expect(campTab('/leaderboard', true)).toBe('ranks')
    expect(campTab('/profile', true)).toBe('stats')
    expect(campTab('/camp?tab=stats', true)).toBe('stats')
    expect(campTab('/camp', true)).toBe('trophies')
    expect(campTab('/camp?tab=nonsense', true)).toBe('trophies')
  })

  it('gives a visitor the ranks only', () => {
    expect(campTab('/camp?tab=trophies', false)).toBe('ranks')
    expect(campTab('/profile', false)).toBe('ranks')
  })
})

describe('the chronicle numbers', () => {
  it('adds up the wins over every boss and works out the accuracy', () => {
    const played = stats({ bossWins: { clion: 3, webstorm: 1 }, answersRight: 13, answersTotal: 16 })
    expect(bossesSlain(played)).toBe(4)
    expect(accuracy(played)).toBe('81%')
    expect(accuracy(stats())).toBe('–')
  })

  it('has a tile for each stat', () => {
    const tiles = statTiles(stats({ bossWins: { clion: 2 }, flagsCaptured: 9, flagsLost: 3, bestStreak: 6, bossesFought: ['clion', 'pycharm'] }))
    expect(tiles.map((tile) => [tile.value, tile.label])).toEqual([
      ['2', 'bosses slain'],
      ['9', 'flags captured'],
      ['3', 'flags stolen from you'],
      ['–', 'quiz accuracy'],
      ['6', 'best answer streak'],
      ['2', 'bosses faced'],
    ])
  })
})

describe('trophies', () => {
  const pois = [spot('a', 'intellij-idea'), spot('b', 'webstorm'), spot('c', 'pycharm'), spot('d', 'intellij-idea'), spot('e', null)]

  it('has one per boss in play, slain, faced or unknown', () => {
    const all = trophies(pois, stats({ bossWins: { 'intellij-idea': 3 }, bossesFought: ['intellij-idea', 'webstorm'] }))
    expect(all).toEqual([
      { bossId: 'intellij-idea', name: 'Twin Dragons', slain: 3, fought: true },
      { bossId: 'webstorm', name: 'Storm Wizard', slain: 0, fought: true },
      { bossId: 'pycharm', name: 'PyCharm', slain: 0, fought: false },
    ])
    expect(headsLine(all)).toBe('1 / 3 heads taken')
  })

  it('makes do with the bosses the player met until the venue arrives', () => {
    expect(trophies(null, stats({ bossesFought: ['clion'], bossWins: { clion: 1 } })).map((trophy) => trophy.bossId)).toEqual(['clion'])
  })

  it('puts three on a shelf', () => {
    expect(shelves([1, 2, 3, 4, 5])).toEqual([
      [1, 2, 3],
      [4, 5],
    ])
  })

  it('draws a head with its count, a shadow, and an empty mount', () => {
    const html = renderWithState(<TrophyShelf pois={pois} stats={stats({ bossWins: { 'intellij-idea': 3 }, bossesFought: ['intellij-idea', 'webstorm'] })} />, readyState())
    expect(html).toContain('Twin Dragons head, slain 3 times')
    expect(html).toContain('x3')
    expect(html).toContain('Storm Wizard, faced but not slain yet')
    expect(html).toContain('Empty mount, boss not yet faced')
    expect(html).toContain('???')
    expect(html).toContain('1 / 3 heads')
  })
})

describe('the flex card', () => {
  it('says the rank out of how many play, and the points', () => {
    expect(cardRankLine({ rank: 5, players: 7, score: 1520 })).toBe('Rank #5 of 7 · 1,520 pts')
    expect(cardRankLine({ rank: 5, players: null, score: 10 })).toBe('Rank #5 · 10 pts')
  })
})

describe('Ranks', () => {
  const entry = (rank: number, username: string, flagsHeld = 0): LeaderboardEntry => ({ rank, playerId: username, username, score: 100 * (10 - rank), flagsHeld })
  const venue = (leaderboard: LeaderboardEntry[]) => ({ leaderboard, pois: [] }) as unknown as DisplaySnapshot

  it('lists every player and marks the one playing', () => {
    const html = renderWithState(<Ranks venue={venue([entry(1, 'vim_slayer', 1), entry(2, 'ana', 2)])} error={null} onRetry={() => {}} me="ana" />, readyState())
    expect(html).toContain('vim_slayer')
    expect(html).toContain('1 flag')
    expect(html).toContain('2 flags')
    expect(html).toContain('data-me="true"')
  })

  it('says that the ranking is on its way, or that it failed', () => {
    expect(renderWithState(<Ranks venue={null} error={null} onRetry={() => {}} me={undefined} />, readyState())).toContain('Loading the ranking')
    expect(renderWithState(<Ranks venue={null} error="No connection" onRetry={() => {}} me={undefined} />, readyState())).toContain('Try again')
  })
})

describe('Chronicle', () => {
  it('shows the stats, and an empty flag list', () => {
    const html = renderWithState(<Chronicle profile={{ ...profile, stats: stats({ flagsCaptured: 9 }) }} />, readyState())
    expect(html).toContain('Your chronicle')
    expect(html).toContain('flags captured')
    expect(html).toContain('no flags yet')
  })

  it('lists the flags the player holds, with what each earns', () => {
    const held = { ...poi, holder: { playerId: 'p1', username: 'ana', timeMs: 1, capturedAt: 1, passivePointsPerMinute: 8 } }
    const html = renderWithState(<Chronicle profile={{ ...profile, flags: [held] }} />, readyState())
    expect(html).toContain('Main hall')
    expect(html).toContain('PyCharm')
    expect(html).toContain('+8/min')
  })

  it('lists only the cooldowns that have not ended', () => {
    const html = renderWithState(
      <Chronicle profile={profile} />,
      readyState({
        cooldowns: [
          { poiId: 'a', poiName: 'Hall', endsAt: 10_000 + 61_000 },
          { poiId: 'b', poiName: 'Cafe', endsAt: 5_000 },
        ],
      }),
    )
    expect(html).toContain('Hall')
    expect(html).toContain('1:01')
    expect(html).not.toContain('Cafe')
  })

  it('asks for an email until there is one, then confirms it', () => {
    expect(renderWithState(<Chronicle profile={{ ...profile, needsEmail: true }} />, readyState())).toContain('type="email"')
    expect(renderWithState(<Chronicle profile={profile} />, readyState())).toContain('Add my email')
    const saved = renderWithState(<Chronicle profile={{ ...profile, emailStatus: 'unverified' }} />, readyState())
    expect(saved).toContain('Saved')
    expect(saved).not.toContain('type="email"')
  })
})

describe('CampScreen', () => {
  it('shows a player their plank, the three tabs and the trophies first', () => {
    const html = renderWithState(<CampScreen />, readyState({ profile: { ...profile, score: 1520, rank: 5 } }))
    expect(html).toContain('Camp')
    expect(html).toContain('role="tablist"')
    for (const tab of ['Ranks', 'Stats', 'Trophies']) expect(html).toContain(tab)
    expect(html).toContain('1,520 pts')
    expect(html).toContain('#5')
    expect(html).toContain('Trophy shelf')
    expect(html).toContain('Flex')
    expect(html).toContain('Next rune')
  })

  it('shows a visitor the ranks only, with the way to join', () => {
    const html = renderWithState(<CampScreen />, readyState({ profile: null }))
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('Flex')
    expect(html).toContain('Leaderboard')
    expect(html).toContain('registration code')
  })
})
