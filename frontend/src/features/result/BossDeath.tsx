import { useEffect, useReducer, useState } from 'react'
import { REDUCED_MOTION, useMediaQuery } from '../../hooks/useMediaQuery.ts'
import { frameStyle, loadSheet, peekSheet } from '../battle/sprites.ts'

/** How far the boss shakes on the first frames of its fall, and how bright the flash is, as in the mockup. */
const SHAKE: Record<number, number> = { 1: 5, 2: 4, 3: 3, 4: 2, 5: 1 }
const FLASH: Record<number, number> = { 1: 0.35, 2: 0.12 }

/**
 * A boss's death, played once, that stays on its last frame. With reduced
 * motion the last frame shows at once. Give it a new `key` to play it again. A boss without a death animation stands still in grey.
 */
export function BossDeath({ sheetUrl, label }: { sheetUrl: string; label: string }) {
  const sheet = peekSheet(sheetUrl)
  const [, arrived] = useReducer((count: number) => count + 1, 0)
  const still = useMediaQuery(REDUCED_MOTION)
  const [frame, setFrame] = useState(0)
  const clip = sheet?.animations.death
  const frames = clip?.frames ?? 0
  const fps = clip?.fps ?? 12

  useEffect(() => {
    if (peekSheet(sheetUrl)) return
    let wanted = true
    loadSheet(sheetUrl).then(
      () => wanted && arrived(),
      (error: unknown) => console.warn(error),
    )
    return () => {
      wanted = false
    }
  }, [sheetUrl])

  useEffect(() => {
    if (frames < 2 || still) return
    let at = 0
    const timer = setInterval(() => {
      at += 1
      setFrame(at)
      if (at >= frames - 1) clearInterval(timer)
    }, 1000 / fps)
    return () => clearInterval(timer)
  }, [frames, fps, still])

  if (!sheet) return <div className="boss-death" style={{ aspectRatio: '1' }} aria-hidden="true" />
  if (!clip) {
    return <div className="boss-death boss-death--grey" role="img" aria-label={label} style={frameStyle(sheet, sheetUrl, 'idle', 0)} />
  }
  const shown = still ? frames - 1 : frame
  const shake = (SHAKE[shown] ?? 0) * 2 * (shown % 2 ? -1 : 1)
  return (
    <div className="boss-death" role="img" aria-label={label}>
      <div style={{ ...frameStyle(sheet, sheetUrl, 'death', shown), transform: shake ? `translateX(${shake}px)` : undefined }} />
      <div className="boss-death__flash" style={{ opacity: FLASH[shown] ?? 0 }} aria-hidden="true" />
    </div>
  )
}
