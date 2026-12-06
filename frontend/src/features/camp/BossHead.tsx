import { useEffect, useReducer } from 'react'
import { bossSheetUrl, frameStyle, loadSheet, peekSheet } from '../battle/sprites.ts'

/**
 * The first idle frame of a boss, drawn `size` pixels wide and moved by `x`, `y` inside its frame,
 * which cuts it to the head. `dark` draws its silhouette: a boss met but not beaten yet.
 */
export function BossHead({ bossId, size, x, y, dark = false }: { bossId: string; size: number; x: number; y: number; dark?: boolean }) {
  const url = bossSheetUrl(bossId)
  const sheet = peekSheet(url)
  const [, arrived] = useReducer((count: number) => count + 1, 0)

  useEffect(() => {
    if (peekSheet(url)) return
    let wanted = true
    loadSheet(url).then(
      () => wanted && arrived(),
      () => {},
    )
    return () => {
      wanted = false
    }
  }, [url])

  if (!sheet) return null
  return (
    <span
      className={dark ? 'camp-head camp-head--dark' : 'camp-head'}
      aria-hidden="true"
      style={{ ...frameStyle(sheet, url, 'idle', 0, size), left: x, top: y }}
    />
  )
}
