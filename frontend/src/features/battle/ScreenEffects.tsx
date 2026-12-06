import { useEffect, useState, type RefObject } from 'react'
import { REDUCED_MOTION, useMediaQuery } from '../../hooks/useMediaQuery.ts'
import { screenState } from './effects.ts'
import { frameStyle, peekSheet } from './sprites.ts'

export interface ScreenEffectsProps {
  bossId: string
  /** The animation the boss attacks with. */
  attack: string
  sheetUrl: string
  /** The fight screen, which the camera shake moves. */
  scene: RefObject<HTMLElement | null>
}

/**
 * One attack's effects on the whole screen, from the moment this is mounted: give it a new key for
 * each attack. Nothing here takes a tap, and nothing shows to players who asked for less motion.
 */
export function ScreenEffects({ bossId, attack, sheetUrl, scene }: ScreenEffectsProps) {
  const still = useMediaQuery(REDUCED_MOTION)
  const sheet = peekSheet(sheetUrl)
  const [ms, setMs] = useState(0)
  const state = sheet && !still ? screenState(bossId, attack, sheet.animations, ms) : null
  const running = state !== null

  useEffect(() => {
    if (!running) return
    const start = performance.now()
    const timer = setInterval(() => setMs(performance.now() - start), 40)
    return () => clearInterval(timer)
  }, [running])

  const x = state?.x ?? 0
  const y = state?.y ?? 0
  useEffect(() => {
    const element = scene.current
    if (!element || (x === 0 && y === 0)) return
    element.style.setProperty('--battle-shake-x', `${x}px`)
    element.style.setProperty('--battle-shake-y', `${y}px`)
    element.setAttribute('data-shaking', '')
    return () => element.removeAttribute('data-shaking')
  }, [scene, x, y])

  if (!sheet || !state) return null
  return (
    <>
      <div className="battle-fx battle-fx--dim" style={{ opacity: state.dim }} aria-hidden="true" />
      {state.overlay && (
        <div className="battle-fx battle-fx--overlay" aria-hidden="true">
          <div className="battle-fx__frame">
            <div style={frameStyle(sheet, sheetUrl, state.overlay.animation, state.overlay.frame)} />
          </div>
        </div>
      )}
      <div className="battle-fx battle-fx--flash" style={{ opacity: state.flash }} aria-hidden="true" />
    </>
  )
}
