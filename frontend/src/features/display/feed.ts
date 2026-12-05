import type { IconName } from '../../components/ui/index.ts'
import type { FeedKind, UnixMs } from '../../types'

const ICONS: Record<FeedKind, IconName> = {
  player_registered: 'players',
  round_started: 'sword',
  flag_captured: 'flag',
  player_died: 'skull',
  player_left: 'leave',
  game_started: 'play',
  game_paused: 'pause',
  game_resumed: 'play',
  flags_reset: 'clock',
  game_ended: 'trophy',
}

/** The icon shown beside a feed event. */
export function feedIcon(kind: FeedKind): IconName {
  return ICONS[kind]
}

/** How long ago something happened, in words short enough for a feed. */
export function timeAgo(at: UnixMs, now: UnixMs): string {
  const seconds = Math.max(0, Math.floor((now - at) / 1000))
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds} s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  return `${Math.floor(minutes / 60)} h ago`
}
