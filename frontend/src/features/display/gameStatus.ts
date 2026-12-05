import type { IconName } from '../../components/ui/index.ts'
import type { Game, UnixMs } from '../../types'

export interface GameStatusLine {
  icon: IconName
  text: string
  /** Calm while fights run, alert while they cannot. */
  tone: 'calm' | 'alert'
}

/** A clock of hours, minutes and seconds, without hours when there are none. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** The one line that says what the game is doing right now. */
export function gameStatusLine(game: Game, serverNow: UnixMs): GameStatusLine {
  switch (game.status) {
    case 'not_started':
      return { icon: 'hourglass', text: 'The game starts soon. Register at our booth!', tone: 'calm' }
    case 'ended':
      return { icon: 'trophy', text: 'The game is over. Thanks for playing!', tone: 'alert' }
    case 'paused':
      return game.resumesAt !== null
        ? { icon: 'pause', text: `Time of peace: fights are back in ${formatClock(game.resumesAt - serverNow)}`, tone: 'alert' }
        : { icon: 'pause', text: 'The game is paused', tone: 'alert' }
    case 'running':
      if (game.fightsBlockedAt !== null && game.fightsBlockedAt <= serverNow) {
        return { icon: 'clock', text: 'No new fights: a break is coming up', tone: 'alert' }
      }
      if (game.nextFlagResetAt !== null) {
        return { icon: 'flag', text: `Flags reset in ${formatClock(game.nextFlagResetAt - serverNow)}`, tone: 'calm' }
      }
      return { icon: 'sword', text: 'Fights are on!', tone: 'calm' }
  }
}
