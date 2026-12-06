import { describe, expect, it } from 'vitest'
import { poi, profile } from '../../store/fixtures.ts'
import { initialState } from '../../store/index.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import type { DisplaySnapshot, FeedEvent, LeaderboardEntry, POI } from '../../types/index.ts'
import { HubMap } from './HubMap.tsx'
import { ROOMS } from './hubMap.ts'
import { defaultSpot, dungeonName, dungeonPlace, feedLine, freshCaptures, holderLine, isSealed, lostFlags, placeSpots, playerColour, playerInk, sandRows, shortRanking, shownName, shownPlace } from './hubView.ts'
import { HubScreen } from './index.ts'

const spot = (id: string, bossId: string | null, extra: Partial<POI> = {}): POI => ({
  ...poi,
  id,
  name: id,
  boss: bossId ? { id: bossId, name: bossId } : null,
  ...extra,
})
const holder = (playerId: string, username: string) => ({ playerId, username, timeMs: 1, capturedAt: 0, passivePointsPerMinute: 10 })
const entry = (place: number, playerId = `p${place}`): LeaderboardEntry => ({ rank: place, playerId, username: playerId, score: 100 - place, flagsHeld: 0 })
const capture: FeedEvent = { id: 'e1', at: 100_000, kind: 'flag_captured', message: 'ana captured the CLion flag', poiId: 'booth', username: 'ana' }

describe('the rooms of the drawn map', () => {
  const roomOf = (pois: POI[]) => Object.fromEntries(placeSpots(pois).map(({ poi, room }) => [poi.id, room.boss]))

  it('give each boss its own room, whatever the order of the spots', () => {
    expect(roomOf([spot('a', 'webstorm'), spot('b', 'clion')])).toEqual({ a: 'webstorm', b: 'clion' })
  })

  it('put a second spot of a boss, and a boss without a room, into free ones', () => {
    const placed = roomOf([spot('empty', null), spot('a', 'clion'), spot('b', 'clion'), spot('c', 'goland')])
    expect(placed.a).toBe('clion')
    expect(new Set(Object.values(placed)).size).toBe(4)
    // The spot without a boss waits for the ones with one.
    expect(placed.b).toBe(ROOMS[0]!.boss)
    expect(placed.c).toBe(ROOMS[1]!.boss)
  })

  it('draw no more spots than there are rooms', () => {
    const many = Array.from({ length: ROOMS.length + 2 }, (_, index) => spot(`s${index}`, 'clion'))
    expect(placeSpots(many)).toHaveLength(ROOMS.length)
  })
})

describe('what the hub says about a spot', () => {
  it('names it after its boss, with the product behind a character', () => {
    expect(dungeonName(spot('Cafe', 'webstorm'))).toBe('Storm Wizard')
    expect(dungeonPlace(spot('Cafe', 'webstorm'))).toBe('WebStorm · Cafe')
    expect(dungeonPlace(spot('Booth', 'clion'))).toBe('Booth')
    expect(dungeonName(spot('Hall', null))).toBe('Hall')
    expect(dungeonPlace(spot('Hall', null))).toBe('no boss yet')
  })

  it('says who has the flag and whether a fight is on', () => {
    expect(holderLine(spot('a', 'clion'), 'p1')).toBe('Unclaimed · free to take')
    expect(holderLine(spot('a', 'clion', { holder: holder('p1', 'ana') }), 'p1')).toBe('Held by you')
    expect(holderLine(spot('a', 'clion', { holder: holder('p2', 'bo'), roundStatus: 'running' }), 'p1')).toBe('Held by bo · fight in progress')
    expect(holderLine(spot('a', 'clion', { capturable: false }), 'p1')).toBe('No flag here')
  })

  it('opens on the spot scanned last, else on one with a free flag', () => {
    const pois = [spot('taken', 'clion', { holder: holder('p2', 'bo') }), spot('free', 'pycharm')]
    expect(defaultSpot(pois, 'taken')?.id).toBe('taken')
    expect(defaultSpot(pois, 'gone')?.id).toBe('free')
    expect(defaultSpot([], undefined)).toBeUndefined()
  })

  it('keeps a player in one colour, and the player themselves in gold', () => {
    expect(playerColour('p2', 'p1')).toBe(playerColour('p2', undefined))
    expect(playerColour('p1', 'p1')).toBe('#f2b04c')
    expect(playerInk('p2', 'p1')).not.toBe(playerColour('p2', 'p1'))
  })
})

describe('the news of the venue', () => {
  it('shows the newest event with its age', () => {
    expect(feedLine([capture], 130_000, 3, 'bo')).toEqual({ text: capture.message, tag: 'just now', tone: 'plain' })
    expect(feedLine([capture], 100_000 + 5 * 60_000, 3, 'ana')).toEqual({ text: capture.message, tag: '5 min ago', tone: 'mine' })
    expect(feedLine([], 0, 1, undefined).text).toBe('1 player in the game. Flags change hands live.')
  })

  it('turns red when the flag taken was the player\'s', () => {
    const line = feedLine([capture], 130_000, 3, 'bo', new Set(['booth']))
    expect(line.tone).toBe('stolen')
    expect(line.text).toBe('ana captured the CLion flag. It was yours!')
  })

  it('notices a flag taken from the player between two looks at the venue', () => {
    const before = [spot('booth', 'clion', { holder: holder('p1', 'ana') }), spot('cafe', 'webstorm', { holder: holder('p1', 'ana') })]
    const after = [spot('booth', 'clion', { holder: holder('p2', 'bo') }), spot('cafe', 'webstorm', { holder: holder('p1', 'ana') })]
    expect(lostFlags(before, after, 'p1')).toEqual(['booth'])
    expect(lostFlags(before, after, undefined)).toEqual([])
  })

  it('runs the hourglass down a row of sand a second', () => {
    expect(sandRows(15_999)).toBe(15)
    expect(sandRows(15_000)).toBe(15)
    expect(sandRows(14_999)).toBe(14)
    expect(sandRows(0)).toBe(0)
  })

  it('rings around a capture of a moment ago only', () => {
    expect(freshCaptures([capture], 105_000)).toEqual(new Set(['booth']))
    expect(freshCaptures([capture], 200_000)).toEqual(new Set())
  })
})

describe('sealed bosses', () => {
  const fought = { ...profile, stats: { ...profile.stats, bossesFought: ['clion'] } }

  it('hide a boss the player has not faced yet behind the spot\'s own name', () => {
    const cafe = spot('Cafe', 'webstorm')
    expect(isSealed(cafe, fought)).toBe(true)
    expect(shownName(cafe, fought)).toBe('Cafe')
    expect(shownPlace(cafe, fought)).toBe('boss unrevealed · sealed')
    expect(isSealed(cafe, null)).toBe(true)
  })

  it('show a boss once faced, and never seal a spot without one', () => {
    const booth = spot('Booth', 'clion')
    expect(isSealed(booth, fought)).toBe(false)
    expect(shownName(booth, fought)).toBe('CLion')
    expect(isSealed(spot('Hall', null), null)).toBe(false)
  })
})

describe('the short ranking', () => {
  const entries = [1, 2, 3, 4, 5].map((place) => entry(place))
  const me = (id: string) => ({ ...profile, id, rank: 41 })

  it('shows four leaders to a visitor, and to a player among the first three', () => {
    for (const viewer of [null, me('p2')]) {
      const { top, below } = shortRanking(entries, viewer)
      expect(top).toHaveLength(4)
      expect(below).toBeNull()
    }
  })

  it('adds a player further down under three leaders, even one who is not on the list', () => {
    expect(shortRanking(entries, me('p5')).below).toEqual(entries[4])
    const outsider = shortRanking(entries, me('p41'))
    expect(outsider.top).toHaveLength(3)
    expect(outsider.below?.rank).toBe(41)
  })
})

describe('the hub', () => {
  const venue = {
    serverTime: 105_000,
    game: { nextFlagResetAt: null },
    pois: [spot('booth', 'clion', { holder: holder('p1', 'ana') }), spot('cafe', 'webstorm')],
    feed: [capture],
    stats: { players: 7, activeRounds: 0, pois: [] },
  } as unknown as DisplaySnapshot
  const me = { ...profile, stats: { ...profile.stats, bossesFought: ['clion'] } }
  const map = (error: string | null = null, snapshot = venue) =>
    renderWithState(<HubMap venue={snapshot} error={error} me={me} hereId="booth" chosenId="booth" onChoose={() => {}} />, readyState())

  it('flies each flag in its room, with its holder, and keeps unfaced bosses in shadow', () => {
    const html = map()
    expect(html).toContain('CLion, flag held by you, you are here')
    expect(html).toContain('cafe, boss not yet faced, unclaimed')
    expect(html).toContain('data-sealed="true"')
    expect(html).toContain('7 players')
    expect(html).toContain('Live')
    expect(map('lost')).toContain('Offline')
  })

  it('shows when the flags reset, only when a reset is planned', () => {
    expect(map()).not.toContain('Flags reset in')
    const resetting = { ...venue, game: { nextFlagResetAt: Date.now() + 2 * 3_600_000 } } as unknown as DisplaySnapshot
    expect(map(null, resetting)).toMatch(/role="timer" aria-label="Flags reset in [\d:]+"/)
  })

  it('invites a visitor, and greets a player by name', () => {
    expect(renderWithState(<HubScreen />, initialState({ token: null, ackedRoundId: null, hint: null }))).toContain('New here?')
    const html = renderWithState(<HubScreen />, readyState())
    expect(html).toContain('My profile: ana')
    expect(html).toContain('Loading the dungeons')
    for (const path of ['/dungeons', '/scanner', '/camp', '/leaderboard', '/profile']) expect(html).toContain(`href="${path}"`)
  })
})
