import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DisplaySnapshot, FeedEvent, LeaderboardEntry, POI, Round, ServerMessage } from '../../types/index.ts'
import { BoothPage } from './BoothPage.tsx'
import { BoothRanks } from './BoothRanks.tsx'
import { BoothView } from './BoothView.tsx'
import { joinUrl, shownAddress } from './boothLink.ts'
import { barShare, bossesOnShow, fightAt, needsFreshBoard, placeName } from './boothView.ts'

const NOW = 1_000_000

function poi(id: string, bossId: string | null, extra: Partial<POI> = {}): POI {
  return {
    id,
    name: `Spot ${id}`,
    hint: '',
    kind: 'spot',
    boss: bossId ? { id: bossId, name: bossId } : null,
    capturable: true,
    holder: null,
    capturePoints: 100,
    roundStatus: 'idle',
    mapX: 0.5,
    mapY: 0.5,
    ...extra,
  } as POI
}

const leaders: LeaderboardEntry[] = Array.from({ length: 14 }, (_, i) => ({
  rank: i + 1,
  playerId: `p${i}`,
  username: `player${i}`,
  score: 5000 - i * 100,
  flagsHeld: i === 0 ? 2 : 0,
}))

function snapshot(extra: Partial<DisplaySnapshot> = {}): DisplaySnapshot {
  return {
    serverTime: NOW,
    game: {
      status: 'running',
      pauseKind: null,
      resumesAt: null,
      nextPeaceAt: null,
      endsAt: null,
      fightsBlockedAt: null,
      nextFlagResetAt: NOW + 65_000,
    },
    pois: [
      poi('a', 'webstorm', {
        holder: { playerId: 'p0', username: 'Ana', timeMs: 30_000, capturedAt: NOW - 5_000, passivePointsPerMinute: 2 },
      }),
      // A stale status: the snapshot's rounds say what is on.
      poi('b', 'pycharm', { roundStatus: 'idle' }),
      poi('c', null),
    ],
    rounds: [{ id: 'r1', poiId: 'b', status: 'running' } as Round],
    questions: [],
    featuredRoundId: null,
    leaderboard: leaders,
    stats: { players: 14, activeRounds: 1, pois: [] },
    feed: [{ id: 'e1', at: NOW - 5_000, kind: 'flag_captured', message: 'Ana captured the WebStorm flag', poiId: 'a', username: 'Ana' }],
    ...extra,
  } as DisplaySnapshot
}

describe('joinUrl', () => {
  it('opens the registration page of the player app by default', () => {
    expect(joinUrl('', 'https://boothbait.example')).toBe('https://boothbait.example/register')
  })

  it('takes a web address from ?url=', () => {
    expect(joinUrl('?url=https%3A%2F%2Fplay.example%2F', 'http://localhost:5173')).toBe('https://play.example/')
  })

  it('ignores ?url= that is not a web address', () => {
    expect(joinUrl('?url=javascript:alert(1)', 'https://boothbait.example')).toBe('https://boothbait.example/register')
    expect(joinUrl('?url=nonsense', 'https://boothbait.example')).toBe('https://boothbait.example/register')
  })

  it('prints the address without its scheme and last slash', () => {
    expect(shownAddress('https://boothbait.example/')).toBe('boothbait.example')
    expect(shownAddress('https://boothbait.example/register')).toBe('boothbait.example/register')
  })
})

describe('BoothView', () => {
  const html = renderToStaticMarkup(<BoothView snapshot={snapshot()} serverNow={NOW} joinUrl="https://boothbait.example/" />)

  it('shows the code to scan with its address', () => {
    expect(html).toContain('Scan to play')
    expect(html).toContain('aria-label="QR code: scan to open the game and register"')
    expect(html).toContain('boothbait.example')
  })

  it('draws the bosses on the map with their holders and fights', () => {
    expect(html).toContain('Storm Wizard')
    expect(html).toContain('Ana')
    expect(html).toContain('Fight on!')
    expect(html).toContain('Unclaimed')
    expect(html).toContain('Flags reset in')
    expect(html).toContain('Ana captured the WebStorm flag')
  })

  it('counts the fights on at the top while the game runs, and the reset on the map', () => {
    expect(html).toContain('fight now')
    expect(html).toContain('online')
    expect(html).toContain('1:05')
  })

  it('carries the game name and the JetBrains logo', () => {
    expect(html).toContain('Booth Crawler')
    expect(html).toContain('src="/assets/brand/jetbrains.png" alt="JetBrains"')
  })

  it('shows the heads of the bosses on the map beside the title', () => {
    expect(html).toContain('/assets/sprites/bosses/webstorm/icon.png')
    expect(html).toContain('/assets/sprites/bosses/pycharm/icon.png')
  })

  it('says at the top when the game is not running', () => {
    const paused = snapshot({
      game: { ...snapshot().game, status: 'paused', pauseKind: 'manual', nextFlagResetAt: null },
    })
    const text = renderToStaticMarkup(<BoothView snapshot={paused} serverNow={NOW} joinUrl="https://x.example/" />)
    expect(text).toContain('The game is paused')
    expect(text).not.toContain('online')
    expect(text).not.toContain('Flags reset in')
  })

  it('shows the battle log, or waits for the first blow', () => {
    expect(html).toContain('Battle log')
    expect(html).toContain('Waiting for the first blow')
    const lines = [{ id: 'x', at: NOW - 3_000, tone: 'crit' as const, text: 'Ana lands a critical hit on Storm Wizard: -30' }]
    const withLog = renderToStaticMarkup(<BoothView snapshot={snapshot()} serverNow={NOW} joinUrl="https://x.example/" log={lines} />)
    expect(withLog).toContain('Ana lands a critical hit on Storm Wizard: -30')
    expect(withLog).toContain('data-tone="crit"')
  })

  it('shows the button that clears the cooldowns only when it can', () => {
    expect(html).not.toContain('Reset cooldowns')
    const withReset = renderToStaticMarkup(
      <BoothView snapshot={snapshot()} serverNow={NOW} joinUrl="https://x.example/" onResetCooldowns={() => Promise.resolve()} />,
    )
    expect(withReset).toContain('Reset cooldowns')
    expect(withReset).toContain('type="button"')
  })

  it('says when it is offline', () => {
    const offline = renderToStaticMarkup(<BoothView snapshot={snapshot()} serverNow={NOW} joinUrl="https://x.example/" offline />)
    expect(offline).toContain('Offline')
  })
})

describe('fightAt', () => {
  const round = (poiId: string, status: Round['status']) => ({ id: `${poiId}-${status}`, poiId, status }) as Round

  it('reads the fight at a spot from the rounds', () => {
    expect(fightAt('a', [])).toBe('idle')
    expect(fightAt('a', [round('b', 'running')])).toBe('idle')
    expect(fightAt('a', [round('a', 'forming')])).toBe('forming')
    expect(fightAt('a', [round('a', 'forming'), round('a', 'running')])).toBe('running')
  })
})

describe('needsFreshBoard', () => {
  it('asks for the board when someone registers, which the server pushes no snapshot for', () => {
    const feed = (kind: FeedEvent['kind']) => ({ type: 'feed.event', at: NOW, data: { id: kind, at: NOW, kind, message: '', poiId: null, username: 'Ana' } }) as ServerMessage
    expect(needsFreshBoard(feed('player_registered'))).toBe(true)
    expect(needsFreshBoard(feed('flag_captured'))).toBe(false)
    expect(needsFreshBoard({ type: 'game.updated', at: NOW, data: snapshot().game })).toBe(false)
  })
})

describe('placeName', () => {
  it('names places as an arcade does', () => {
    const names: string[] = []
    for (const rank of [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111]) names.push(placeName(rank))
    expect(names).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th'])
  })
})

describe('barShare', () => {
  it('measures a score against the leader, with a sliver for nothing or less', () => {
    expect(barShare(500, 1000)).toBe(0.5)
    expect(barShare(1000, 1000)).toBe(1)
    expect(barShare(-50, 1000)).toBe(0.04)
    expect(barShare(0, 0)).toBe(0.04)
    expect(barShare(-10, -5)).toBe(0.04)
  })
})

describe('bossesOnShow', () => {
  it('lists each boss with a head once, leaving out those without art and spots without a boss', () => {
    const pois = [poi('a', 'webstorm'), poi('b', 'rustrover'), poi('c', null), poi('d', 'webstorm'), poi('e', 'clion')]
    expect(bossesOnShow(pois)).toEqual(['webstorm', 'clion'])
  })
})

describe('BoothRanks', () => {
  it('shows the top ten, with the podium marked', () => {
    const html = renderToStaticMarkup(<BoothRanks entries={leaders} />)
    expect(html.match(/<li/g)).toHaveLength(10)
    expect(html).toContain('player9')
    expect(html).not.toContain('player10')
    expect(html.match(/data-place=/g)).toHaveLength(3)
    expect(html).toContain('flags held')
    expect(html).toContain('5,000')
  })

  it('crowns only the first line when several players share the first place', () => {
    const tied = leaders.slice(0, 3).map((entry) => ({ ...entry, rank: 1, score: 0 }))
    expect(renderToStaticMarkup(<BoothRanks entries={tied} />).match(/booth-ranks__crown/g)).toHaveLength(1)
  })

  it('invites players while it is empty', () => {
    expect(renderToStaticMarkup(<BoothRanks entries={[]} />)).toContain('No players yet')
  })
})

describe('BoothPage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says it is connecting until the first snapshot', () => {
    vi.stubGlobal('location', { search: '?mock=1', origin: 'https://boothbait.example' })
    expect(renderToStaticMarkup(<BoothPage />)).toContain('Connecting')
  })
})
