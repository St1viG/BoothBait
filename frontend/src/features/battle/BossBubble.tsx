import { useEffect, useState, type CSSProperties } from 'react'
import { tauntFor } from '../../lib/taunts.ts'
import { bubbleFor } from './bubble.ts'
import type { Cue } from './taunts.ts'

export interface BossBubbleProps {
  bossId: string
  cue: Cue | null
}

/** What the boss says, in a bubble that stays a moment and goes. It takes no tap and is not read out. */
export function BossBubble({ bossId, cue }: BossBubbleProps) {
  const [gone, setGone] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<string | null>(null)
  const text = cue ? tauntFor(bossId, cue.kind, cue.key) : null
  const bubble = cue && text ? bubbleFor(cue.kind, text, cue.key) : null
  const key = cue?.key
  const ms = bubble?.ms

  useEffect(() => {
    if (key === undefined || ms === undefined) return
    const timer = setTimeout(() => setGone(key), ms)
    return () => clearTimeout(timer)
  }, [key, ms])

  if (!cue || !bubble || !text || gone === cue.key) return null
  const [x, y, width, height] = bubble.box
  const style = {
    '--w': bubble.width,
    '--h': bubble.height,
    '--x': x,
    '--y': y,
    '--tw': width,
    '--th': height,
    '--font': bubble.font,
  } as CSSProperties
  return (
    <div className="battle-bubble" data-side={bubble.side} data-ready={loaded === bubble.src} style={style} aria-hidden="true">
      {/* Shown once its picture has arrived, so that the words never stand alone. */}
      <img src={bubble.src} alt="" draggable={false} onLoad={() => setLoaded(bubble.src)} />
      <p className="battle-bubble__text">{text}</p>
    </div>
  )
}
