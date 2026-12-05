import { describeError, isApiError } from '../../api/index.ts'
import type { IconName } from '../../components/ui/index.ts'
import { bossName } from '../../lib/bosses.ts'
import type { ScanResult } from '../../types/index.ts'

export interface ScanMessage {
  title: string
  body: string
  icon: IconName
  /** When the player can try again, if the server said so. */
  countdownTo: number | null
  /** What the countdown counts to, for example "You can fight here again in". */
  countdownLabel: string | null
  /** What to tell the player when the countdown has run out. */
  countdownDone: string | null
}

/** The words for a scan the server refused or could not turn into a fight. */
export function describeScan(result: ScanResult): ScanMessage {
  const spot = result.poi.name
  const boss = result.poi.boss ? bossName(result.poi.boss.id) : 'the boss'
  const message = (title: string, body: string, icon: IconName): ScanMessage => ({
    title,
    body,
    icon,
    countdownTo: null,
    countdownLabel: null,
    countdownDone: null,
  })

  switch (result.outcome) {
    case 'go_to_booth':
      return message(
        'Register at our booth first',
        'You need a name before you can fight. Go to the BoothBait booth, scan its QR code and pick one: your first fight happens there.',
        'qr',
      )
    case 'round_running':
      return message(
        'A fight is in progress here',
        `Someone is fighting ${boss} at ${spot} right now. There is no queue: wait for the round to end, then scan again.`,
        'hourglass',
      )
    case 'round_full':
      return message(
        'This round is full',
        `Five players are already waiting to fight ${boss} at ${spot}. Wait for the round to end, then scan again.`,
        'players',
      )
    case 'cooldown':
      return {
        ...message('You are on cooldown here', `You fought ${boss} at ${spot} recently. Other spots are still open.`, 'clock'),
        countdownTo: result.retryAt,
        countdownLabel: 'You can fight here again in',
        countdownDone: 'The cooldown is over. Scan the code again to fight.',
      }
    case 'holder':
      return message(
        'This flag is already yours',
        `You hold the flag at ${spot}, so you cannot fight for it. It earns you points while you hold it. Someone else has to capture it first.`,
        'flag',
      )
    case 'paused':
      return {
        ...message('The game is paused', 'The organizers paused the game. No fights start until they resume it.', 'pause'),
        countdownTo: result.retryAt,
        countdownLabel: result.retryAt ? 'Fights reopen in' : null,
        countdownDone: result.retryAt ? 'Fights should be open again. Scan the code to try.' : null,
      }
    case 'closing_soon':
      return {
        ...message(
          'Fights are closing soon',
          'No new fights start in the last minutes before a break or the end of the game, so none gets cut off.',
          'clock',
        ),
        countdownTo: result.retryAt,
        countdownLabel: result.retryAt ? 'Fights reopen in' : null,
        countdownDone: result.retryAt ? 'Fights should be open again. Scan the code to try.' : null,
      }
    case 'not_started':
      return message('The game has not started', 'Wait for the organizers to start it, then scan again.', 'hourglass')
    case 'ended':
      return message('The game is over', 'Thanks for playing! The final leaderboard is on the venue screens.', 'trophy')
    case 'unavailable':
      return message('No boss here yet', `${spot} has no boss to fight at the moment. Try another spot.`, 'cross')
    case 'already_fighting':
      return message('You are already in a fight', 'Finish your current fight before you start another one.', 'sword')
    case 'joined':
    case 'register':
      return message('Scanned', `Code of ${spot} accepted.`, 'check')
  }
}

/**
 * What to tell a player whose scan failed before a fight could start. An expired code
 * is told as it happens at a spot: the tablet's code refreshes every few seconds, so
 * the player scanned one that had already been replaced. (The register screen has its
 * own words, for a player who was typing a name.)
 */
export function describeScanError(error: unknown): string {
  if (isApiError(error, 'code_expired')) {
    return 'The QR code changed before the game could read it. The code on the tablet refreshes every few seconds: scan it again.'
  }
  return describeError(error)
}
