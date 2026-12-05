import type { Round, ServerMessage, TabletSnapshot, UnixMs } from '../../types'

/** What the tablet knows: the latest snapshot and how far the server clock is ahead of ours. */
export interface TabletState {
  snapshot: TabletSnapshot
  /** Server time minus local time, in milliseconds. Add it to Date.now() to get server time. */
  clockOffsetMs: number
}

/**
 * Applies one server message. A tablet gets a fresh `tablet.snapshot` whenever
 * its QR code, the game or its POI's round changes, so the other messages only
 * keep the game and the flag current in between. Returns null until the first
 * snapshot arrives.
 */
export function applyTabletMessage(
  state: TabletState | null,
  message: ServerMessage,
  receivedAt: UnixMs,
): TabletState | null {
  if (message.type === 'tablet.snapshot') {
    return { snapshot: message.data, clockOffsetMs: message.data.serverTime - receivedAt }
  }
  if (!state) return null

  const clockOffsetMs = message.at - receivedAt
  switch (message.type) {
    case 'game.updated':
      return { clockOffsetMs, snapshot: { ...state.snapshot, game: message.data } }
    case 'flag.captured':
      if (message.data.id !== state.snapshot.poi.id) return { ...state, clockOffsetMs }
      return { clockOffsetMs, snapshot: { ...state.snapshot, poi: message.data } }
    default:
      return { ...state, clockOffsetMs }
  }
}

/** What the tablet shows, from the most to the least important state. */
export type TabletScreen =
  | { kind: 'not_started' }
  | { kind: 'paused'; resumesAt: UnixMs | null }
  | { kind: 'ended' }
  | { kind: 'no_boss' }
  | { kind: 'running'; round: Round }
  | { kind: 'forming'; round: Round; msLeft: number; full: boolean }
  | { kind: 'closing_soon' }
  | { kind: 'idle' }

/** Picks the screen for a snapshot at the given server time. */
export function tabletScreen(snapshot: TabletSnapshot, serverNow: UnixMs): TabletScreen {
  const { game, poi, round } = snapshot
  if (game.status === 'not_started') return { kind: 'not_started' }
  if (game.status === 'paused') return { kind: 'paused', resumesAt: game.resumesAt }
  if (game.status === 'ended') return { kind: 'ended' }
  if (round?.status === 'running') return { kind: 'running', round }
  if (round?.status === 'forming') {
    return {
      kind: 'forming',
      round,
      msLeft: Math.max(0, round.startsAt - serverNow),
      full: round.fighters.length >= round.maxFighters,
    }
  }
  if (!poi.boss) return { kind: 'no_boss' }
  if (game.fightsBlockedAt !== null && game.fightsBlockedAt <= serverNow) return { kind: 'closing_soon' }
  return { kind: 'idle' }
}

/** Whether players can scan the QR code on this screen. */
export function showsQr(screen: TabletScreen): boolean {
  return screen.kind === 'idle' || (screen.kind === 'forming' && !screen.full)
}

/** Formats a length of time as m:ss, rounding up so a countdown never shows 0:00 early. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/** Formats a fight time such as 42.3 s. */
export function formatFightTime(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`
}
