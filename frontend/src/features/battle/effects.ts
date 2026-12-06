// What some attacks do to the whole screen, as the art that came with them describes it.

import type { SheetAnimation } from './sprites.ts'

interface AttackEffect {
  /** One value per frame of the packed attack: how dark the cave behind the boss gets, 0 to 1. */
  dim?: Record<number, number>
  /** How white the whole screen gets, 0 to 1. */
  flash?: Record<number, number>
  /** How far the camera shakes, in pixels of the 256 px art. */
  shake?: Record<number, number>
  /** A row of the boss's sheet drawn over the screen, from the given frame of the attack on. */
  overlay?: { animation: string; from: number }
}

// Keyed by boss id and animation. The frame numbers count the packed frames (see
// `art/sprites.config.mjs`), so they have to follow when an attack is cut differently.
const EFFECTS: Record<string, AttackEffect> = {
  // The Storm Wizard's lightning: the cave darkens while the staff charges, then the strike.
  'webstorm/attack': {
    dim: { 3: 0.05, 4: 0.18, 5: 0.26, 6: 0.33, 7: 0.37, 8: 0.38, 9: 0.38 },
    flash: { 10: 1, 11: 1, 12: 0.72, 13: 0.34 },
    shake: { 10: 5, 11: 4, 12: 2 },
  },
  // The cobra's bite leaves fang marks, its spit lands on the player's view.
  'pycharm/attack': { overlay: { animation: 'bitefx', from: 7 } },
  'pycharm/special': { overlay: { animation: 'spitfx', from: 10 } },
}

export interface ScreenState {
  dim: number
  flash: number
  /** The camera's offset, in CSS pixels. */
  x: number
  y: number
  overlay: { animation: string; frame: number } | null
}

/** The art's pixels are about this many CSS pixels on a phone. */
const SHAKE_SCALE = 1.5
const SHAKE_STEP_MS = 40

/**
 * What the screen shows `ms` after an attack started, or null when the attack does nothing to it,
 * or no longer does.
 */
export function screenState(bossId: string, attack: string, animations: Record<string, SheetAnimation>, ms: number): ScreenState | null {
  const effect = EFFECTS[`${bossId}/${attack}`]
  const clip = animations[attack]
  if (!effect || !clip) return null
  const overlayClip = effect.overlay && animations[effect.overlay.animation]
  const overlayAt = effect.overlay ? (effect.overlay.from * 1000) / clip.fps : 0
  const attackEnd = (clip.frames * 1000) / clip.fps
  const overlayEnd = overlayClip ? overlayAt + (overlayClip.frames * 1000) / overlayClip.fps : 0
  if (ms >= Math.max(attackEnd, overlayEnd)) return null

  const frame = Math.floor((ms * clip.fps) / 1000)
  const amplitude = (effect.shake?.[frame] ?? 0) * SHAKE_SCALE
  const step = Math.floor(ms / SHAKE_STEP_MS)
  const overlayShows = overlayClip !== undefined && ms >= overlayAt && ms < overlayEnd
  return {
    dim: effect.dim?.[frame] ?? 0,
    flash: effect.flash?.[frame] ?? 0,
    x: amplitude && (step % 2 === 0 ? amplitude : -amplitude),
    y: amplitude && (step % 4 < 2 ? amplitude / 2 : -amplitude / 2),
    overlay: overlayShows
      ? { animation: effect.overlay!.animation, frame: Math.floor(((ms - overlayAt) * overlayClip.fps) / 1000) }
      : null,
  }
}
