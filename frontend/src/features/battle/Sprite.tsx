import { useEffect, useReducer, useState } from 'react'
import { REDUCED_MOTION, useMediaQuery } from '../../hooks/useMediaQuery.ts'
import { frameStyle, loadSheet, peekSheet } from './sprites.ts'

export interface SpriteProps {
  /** URL of the sheet's `sheet.json`. */
  sheetUrl: string
  /** The animation to play. Ones that do not loop play once, then the sprite goes back to `idle`. */
  animation: string
  /** Changes to play the same animation again, for example once per answer. */
  playKey?: string | number
  /** Width of one frame on screen, in CSS pixels. Without it the sprite fills its container's width. */
  size?: number
  flip?: boolean
  label: string
}

interface Playback {
  /** What was asked for, to notice a new request. */
  animation: string
  playKey: string | number | undefined
  /** What is playing: the request, or idle once a one-shot has finished. */
  current: string
  frame: number
}

/** Plays a sprite sheet. While the sheet loads, or if it cannot, only empty space is drawn: the fight does not depend on it. */
export function Sprite({ sheetUrl, animation, playKey, size, flip = false, label }: SpriteProps) {
  // A sheet that was warmed up in advance is there on the first render: no empty frame, no jump.
  const sheet = peekSheet(sheetUrl)
  const [, sheetArrived] = useReducer((count: number) => count + 1, 0)
  const still = useMediaQuery(REDUCED_MOTION)
  const [playback, setPlayback] = useState<Playback>({ animation, playKey, current: animation, frame: 0 })

  // A new animation, or the same one asked for again, starts from its first frame.
  if (playback.animation !== animation || playback.playKey !== playKey) {
    setPlayback({ animation, playKey, current: animation, frame: 0 })
  }

  useEffect(() => {
    if (peekSheet(sheetUrl)) return
    let wanted = true
    loadSheet(sheetUrl).then(
      () => wanted && sheetArrived(),
      (error: unknown) => console.warn(error),
    )
    return () => {
      wanted = false
    }
  }, [sheetUrl])

  // With reduced motion the sprite holds the first frame of its idle pose, whatever happens in the fight.
  const shown = still ? 'idle' : playback.current
  const clip = sheet?.animations[shown]
  const clipFrames = clip?.frames ?? 0
  const clipFps = clip?.fps ?? 1
  const clipLoops = clip?.loop ?? true

  useEffect(() => {
    if (clipFrames < 2 || still) return
    const timer = setInterval(() => {
      setPlayback((previous) => {
        const last = previous.frame + 1 >= clipFrames
        if (!last) return { ...previous, frame: previous.frame + 1 }
        if (clipLoops) return { ...previous, frame: 0 }
        // A one-shot ends: hand over to idle, which loops.
        return previous.current === 'idle' ? previous : { ...previous, current: 'idle', frame: 0 }
      })
    }, 1000 / clipFps)
    return () => clearInterval(timer)
  }, [clipFrames, clipFps, clipLoops, playback.current, still])

  if (!sheet) return <div style={size === undefined ? { width: '100%', aspectRatio: '1' } : { width: size, height: size }} aria-hidden="true" />
  return (
    <div
      role="img"
      aria-label={label}
      style={{
        ...frameStyle(sheet, sheetUrl, shown, still ? 0 : playback.frame, size),
        transform: flip ? 'scaleX(-1)' : undefined,
      }}
    />
  )
}
