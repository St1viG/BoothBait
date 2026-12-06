import type { TauntKind } from '../../lib/taunts.ts'
import type { AnswerResult } from '../../types/index.ts'

/** A moment the boss speaks at, and a key that is new for each one. */
export interface Cue {
  key: string
  kind: TauntKind
}

/** The boss speaks as its health falls below each of these shares. */
const BOSS_LOW = [0.3, 0.1]
/** And at every miss while the player has this share of their health or less. */
const PLAYER_LOW = 0.2

/**
 * What the boss should say now, if anything: its greeting while the first question is open, then
 * something about the last answer. A right answer only makes it speak when it brings the boss across
 * one of the thresholds, so that the boss does not talk at every hit.
 */
export function tauntCue(roundId: string, firstQuestionOpen: boolean, answer: AnswerResult | null): Cue | null {
  if (answer && answer.roundId === roundId) {
    const key = `${answer.roundId}:${answer.seq}`
    const { fighter } = answer
    if (answer.outcome !== 'correct') {
      const left = fighter.health / Math.max(1, fighter.maxHealth)
      return { key, kind: left > 0 && left <= PLAYER_LOW ? 'playerLow' : 'miss' }
    }
    const after = fighter.bossHealth / Math.max(1, fighter.bossMaxHealth)
    const before = (fighter.bossHealth + answer.bossDamage) / Math.max(1, fighter.bossMaxHealth)
    const crossed = BOSS_LOW.some((share) => before > share && after <= share)
    return after > 0 && crossed ? { key, kind: 'bossLow' } : null
  }
  return firstQuestionOpen ? { key: `${roundId}:start`, kind: 'start' } : null
}

/** The bosses that spit, and so shout when they do. */
const SPITTERS = ['pycharm']

/** Whether this attack is a spit: the cobra's `special`. */
export function spits(bossId: string, attack: string): boolean {
  return attack === 'special' && SPITTERS.includes(bossId)
}

/** The cue, or what the boss shouts when it spits instead, in place of the line for the miss that made it spit. */
export function spitCue(cue: Cue | null, bossId: string, attack: string): Cue | null {
  return cue && (cue.kind === 'miss' || cue.kind === 'playerLow') && spits(bossId, attack) ? { key: cue.key, kind: 'spit' } : cue
}
