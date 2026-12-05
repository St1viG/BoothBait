import type { EffectName } from '../../components/particles/index.ts'
import { BUZZ_WRONG } from '../../lib/haptics.ts'
import type { SoundName } from '../../lib/sound.ts'
import type { AnswerResult } from '../../types/index.ts'

/** Who an effect is played on. */
export type Target = 'boss' | 'player'

export interface Beat {
  effect: EffectName
  target: Target
}

/** What an answer sets off, apart from the numbers and the line of text, which say the same in words. */
export interface AnswerFeel {
  bursts: Beat[]
  sounds: SoundName[]
  /** A vibration, in milliseconds, or null for none. */
  buzz: number | null
}

/** The particles, sounds and buzz for one answer result. All of it is decoration. */
export function answerFeel(result: AnswerResult): AnswerFeel {
  if (result.outcome === 'correct') {
    const bursts: Beat[] = [{ effect: result.crit ? 'crit' : 'hit', target: 'boss' }]
    if (result.fighter.stacks > 1) bursts.push({ effect: 'stack', target: 'player' })
    return { bursts, sounds: [result.crit ? 'crit' : 'correct', 'bossHit'], buzz: null }
  }
  return { bursts: [{ effect: 'damage', target: 'player' }], sounds: ['wrong'], buzz: BUZZ_WRONG }
}

interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Where an effect is centred: the middle of the boss or of the hearts, in CSS pixels from the scene's corner. */
export function centerWithin(target: Box, scene: Box) {
  return { x: target.left - scene.left + target.width / 2, y: target.top - scene.top + target.height / 2 }
}
