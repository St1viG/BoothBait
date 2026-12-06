import type { IconName } from '../../components/ui/index.ts'
import { bossName, bossTitle } from '../../lib/bosses.ts'
import { formatFightTime } from '../../lib/format.ts'
import type { CancelReason, FightResult } from '../../types/index.ts'

export type ResultTone = 'win' | 'lose' | 'neutral'

export interface ResultMessage {
  title: string
  /** Sentences under the title. */
  lines: string[]
  tone: ResultTone
  icon: IconName
  /** The particle effect to play, if any. */
  effect: 'capture' | 'death' | null
}

const cancelWords: Record<CancelReason, string> = {
  pause: 'The game was paused.',
  flag_reset: 'All flags were reset.',
  map_reset: 'An organizer reset the map.',
  game_end: 'The game ended.',
  wipe: 'An organizer wiped the game.',
}

/** What to tell a player about the fight that just ended for them, whatever the way it ended. */
export function describeResult(result: FightResult, spot: string): ResultMessage {
  const boss = bossName(result.bossId)

  switch (result.outcome) {
    case 'won': {
      const time = result.timeMs !== null ? ` in ${formatFightTime(result.timeMs)}` : ''
      if (result.capture === 'captured') {
        // The words of the "Flag captured" page, which shows the numbers next to them.
        const title = bossTitle(result.bossId)
        const fallen = title === boss ? `${boss} has fallen` : `The ${title} has fallen`
        const flag = result.holderName ? `Flag taken from ${result.holderName}.` : `The flag at ${spot} is captured.`
        return { title: 'Flag captured!', lines: [fallen, `${flag} Yours until someone steals it.`], tone: 'win', icon: 'flag', effect: 'capture' }
      }
      if (result.capture === 'too_slow') {
        const holder = result.holderName ?? 'The holder'
        const target =
          result.holderTimeMs !== null && result.timeMs !== null
            ? ` ${holder} did it in ${formatFightTime(result.holderTimeMs)} and you took ${formatFightTime(result.timeMs)}.`
            : ''
        return {
          title: 'Boss beaten, but not fast enough',
          lines: [`You killed ${boss}${time}, but to take a held flag you have to be faster.${target}`, 'You get no points this time.'],
          tone: 'neutral',
          icon: 'clock',
          effect: null,
        }
      }
      return {
        title: 'Boss beaten!',
        lines: [`You killed ${boss}${time}. There is no flag to capture at ${spot}.`],
        tone: 'win',
        icon: 'trophy',
        effect: null,
      }
    }
    case 'died': {
      // The words of the defeat page, which shows the numbers next to them.
      const title = bossTitle(result.bossId)
      return {
        title: 'The boss got you',
        lines: [
          `${title === boss ? boss : `The ${title}`} wore you down`,
          result.cooldownEndsAt === null ? 'Try again when you are ready.' : `You cannot fight at ${spot} for a while.`,
        ],
        tone: 'lose',
        icon: 'skull',
        effect: 'death',
      }
    }
    case 'left':
      return {
        title: 'You left the fight',
        lines:
          result.pointsDelta < 0
            ? ['Leaving costs the same points as losing.']
            : ['Leaving costs points, but nothing was taken from you: the fight had not started, or you had none.'],
        tone: 'lose',
        icon: 'leave',
        effect: null,
      }
    case 'beaten':
      return {
        title: result.winnerName ? `${result.winnerName} was faster` : 'Someone else won',
        lines: [`${result.winnerName ?? 'Another player'} killed ${boss} first, which ended the round. You keep your points: there are none to gain or lose.`],
        tone: 'neutral',
        icon: 'players',
        effect: null,
      }
    case 'cancelled':
      return {
        title: 'The fight was cancelled',
        lines: [`${result.cancelReason ? cancelWords[result.cancelReason] : 'The round was stopped.'} Nothing changes: no points lost or gained, and no cooldown.`],
        tone: 'neutral',
        icon: 'pause',
        effect: null,
      }
  }
}
