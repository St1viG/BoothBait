import { useEffect, useState } from 'react'
import { bossHurt } from '../../lib/bosses.ts'
import { animationMs, bossSheetUrl, frameAt, framePosition, isSpriteSheet, sheetImageUrl, type SpriteSheet } from './sprite.ts'

export interface BossSpriteProps {
  bossId: string
  /** Shown while the sheet loads, and if it never does. */
  name: string
  /** Changes each time the boss is hit, to play its hurt animation once. */
  hitKey?: string | number
  /** Plays the death animation and stays on its last frame. */
  dead?: boolean
  scale?: number
}

const sheets = new Map<string, Promise<SpriteSheet | null>>()

function loadSheet(url: string): Promise<SpriteSheet | null> {
  let sheet = sheets.get(url)
  if (!sheet) {
    sheet = fetch(url)
      .then((response) => (response.ok ? response.json() : null))
      .then((json: unknown) => (isSpriteSheet(json) ? json : null))
      .catch(() => null)
    sheets.set(url, sheet)
  }
  return sheet
}

/** A boss from its sprite sheet: idle, hurt when hit, and its death. */
export function BossSprite({ bossId, name, hitKey, dead = false, scale = 1 }: BossSpriteProps) {
  const url = bossSheetUrl(bossId)
  const [loaded, setLoaded] = useState<{ url: string; sheet: SpriteSheet | null } | null>(null)
  const [now, setNow] = useState(() => performance.now())
  const [hitAt, setHitAt] = useState<{ key: BossSpriteProps['hitKey']; at: number }>({ key: hitKey, at: -Infinity })
  const [deadAt, setDeadAt] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    void loadSheet(url).then((sheet) => {
      if (!cancelled) setLoaded({ url, sheet })
    })
    return () => {
      cancelled = true
    }
  }, [url])

  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 50)
    return () => clearInterval(timer)
  }, [])

  // Start the one-shot animations when the props change, adjusting state during render.
  if (hitKey !== hitAt.key) setHitAt({ key: hitKey, at: now })
  if (dead && deadAt === null) setDeadAt(now)
  if (!dead && deadAt !== null) setDeadAt(null)

  const sheet = loaded?.url === url ? loaded.sheet : null
  if (!sheet) return <div className="bb-boss bb-boss--text">{name}</div>

  const { animations } = sheet
  const hurt = animations[bossHurt(animations, String(hitAt.key ?? ''))]
  let animation = animations.idle
  let started = 0
  if (deadAt !== null && animations.death) {
    animation = animations.death
    started = deadAt
  } else if (hurt && now - hitAt.at < animationMs(hurt)) {
    animation = hurt
    started = hitAt.at
  }
  if (!animation) return <div className="bb-boss bb-boss--text">{name}</div>

  return (
    <div
      className="bb-boss"
      role="img"
      aria-label={name}
      style={{
        width: sheet.frameWidth * scale,
        height: sheet.frameHeight * scale,
        backgroundImage: `url("${sheetImageUrl(url, sheet)}")`,
        backgroundSize: `${sheet.columns * sheet.frameWidth * scale}px ${sheet.rows * sheet.frameHeight * scale}px`,
        backgroundPosition: framePosition(sheet, animation, frameAt(animation, now - started), scale),
        imageRendering: 'pixelated',
      }}
    />
  )
}
