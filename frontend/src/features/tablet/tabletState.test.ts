import { describe, expect, it } from 'vitest'
import type { Game, POI, Round, ServerMessage, TabletSnapshot } from '../../types'
import {
  applyTabletMessage,
  formatCountdown,
  formatFightTime,
  showsQr,
  tabletScreen,
} from './tabletState.ts'

const T0 = 1_765_000_000_000

const game: Game = {
  status: 'running',
  pauseKind: null,
  resumesAt: null,
  nextPeaceAt: null,
  endsAt: null,
  fightsBlockedAt: null,
  nextFlagResetAt: null,
}

const poi: POI = {
  id: 'spot-1',
  name: 'Spot 1',
  hint: '',
  kind: 'spot',
  boss: { id: 'clion', name: 'CLion' },
  capturable: true,
  holder: null,
  capturePoints: 100,
  roundStatus: 'idle',
  mapX: 0.5,
  mapY: 0.5,
}

function round(status: Round['status'], fighters: number): Round {
  return {
    id: 'r1',
    poiId: poi.id,
    bossId: 'clion',
    status,
    createdAt: T0,
    startsAt: T0 + 15_000,
    endedAt: null,
    endReason: null,
    cancelReason: null,
    maxFighters: 5,
    fighters: Array.from({ length: fighters }, (_, i) => ({
      playerId: `p${i}`,
      username: `player${i}`,
      status: 'waiting' as const,
      health: 100,
      maxHealth: 100,
      bossHealth: 130,
      bossMaxHealth: 130,
      stacks: 0,
      timeMs: null,
    })),
  }
}

const snapshot: TabletSnapshot = {
  serverTime: T0,
  game,
  poi,
  round: null,
  qr: { url: 'https://example.com/scan?code=a', expiresAt: T0 + 10_000 },
}

describe('applyTabletMessage', () => {
  const first = applyTabletMessage(null, { type: 'tablet.snapshot', at: T0, data: snapshot }, T0 - 2000)

  it('waits for a snapshot and takes the clock offset from it', () => {
    expect(applyTabletMessage(null, { type: 'ping', at: T0, data: {} }, T0)).toBeNull()
    expect(first?.snapshot).toBe(snapshot)
    expect(first?.clockOffsetMs).toBe(2000)
  })

  it('keeps the game current', () => {
    const message: ServerMessage = { type: 'game.updated', at: T0, data: { ...game, status: 'paused' } }
    expect(applyTabletMessage(first, message, T0)?.snapshot.game.status).toBe('paused')
  })

  it('updates the flag only for its own POI', () => {
    const holder = { playerId: 'p1', username: 'ana', timeMs: 1, capturedAt: T0, passivePointsPerMinute: 10 }
    const own: ServerMessage = { type: 'flag.captured', at: T0, data: { ...poi, holder } }
    const other: ServerMessage = { type: 'flag.captured', at: T0, data: { ...poi, id: 'elsewhere', holder } }
    expect(applyTabletMessage(first, own, T0)?.snapshot.poi.holder?.username).toBe('ana')
    expect(applyTabletMessage(first, other, T0)?.snapshot.poi.holder).toBeNull()
  })
})

describe('tabletScreen', () => {
  it('puts the game state first', () => {
    expect(tabletScreen({ ...snapshot, game: { ...game, status: 'not_started' } }, T0).kind).toBe('not_started')
    expect(tabletScreen({ ...snapshot, game: { ...game, status: 'ended' } }, T0).kind).toBe('ended')
    const peace = { ...game, status: 'paused' as const, pauseKind: 'scheduled' as const, resumesAt: T0 + 60_000 }
    expect(tabletScreen({ ...snapshot, game: peace }, T0)).toEqual({ kind: 'paused', resumesAt: T0 + 60_000 })
  })

  it('shows a forming round with the time left, and a running one', () => {
    expect(tabletScreen({ ...snapshot, round: round('forming', 2) }, T0 + 5000)).toEqual({
      kind: 'forming',
      round: round('forming', 2),
      msLeft: 10_000,
      full: false,
    })
    expect(tabletScreen({ ...snapshot, round: round('running', 2) }, T0).kind).toBe('running')
  })

  it('tells a POI without a boss, the cutoff and an idle POI apart', () => {
    expect(tabletScreen({ ...snapshot, poi: { ...poi, boss: null } }, T0).kind).toBe('no_boss')
    expect(tabletScreen({ ...snapshot, game: { ...game, fightsBlockedAt: T0 } }, T0).kind).toBe('closing_soon')
    expect(tabletScreen({ ...snapshot, game: { ...game, fightsBlockedAt: T0 + 1 } }, T0).kind).toBe('idle')
  })

  it('stops offering the QR code once the round is full', () => {
    const full = tabletScreen({ ...snapshot, round: round('forming', 5) }, T0)
    expect(full).toMatchObject({ kind: 'forming', full: true })
    expect(showsQr(full)).toBe(false)
    expect(showsQr({ kind: 'idle' })).toBe(true)
    expect(showsQr({ kind: 'paused', resumesAt: null })).toBe(false)
  })
})

describe('formatting', () => {
  it('formats countdowns, rounding up', () => {
    expect(formatCountdown(0)).toBe('0:00')
    expect(formatCountdown(1)).toBe('0:01')
    expect(formatCountdown(65_000)).toBe('1:05')
    expect(formatCountdown(-500)).toBe('0:00')
  })

  it('formats fight times', () => {
    expect(formatFightTime(21_400)).toBe('21.4 s')
  })
})
