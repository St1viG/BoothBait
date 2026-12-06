/**
 * What happens between START and the map: the dungeon's doors swing open, the view walks in
 * through them and fades to black, and the map fades in. The timing is that of the design mockup.
 */
import { useEffect, useState } from 'react'
import { navigate } from '../../pages/router.ts'

/** The doors move at 12 frames a second. */
export const DOOR_TICK_MS = 1000 / 12
/** The tick at which the doors have been open long enough and the walk in starts. */
export const ENTER_TICK = 25
/** The walk in: a 1.2 s zoom and a fade to black (`menu.css`), then a moment of black. */
export const ENTER_MS = 1500

/** The sheet `title-door.png` has 5 columns and 4 rows. */
const COLUMNS = 5
const ROWS = 4
/** Frames 0 to 15 swing the doors open; the rest repeat the light of the open doorway. */
const OPEN_FRAME = 16
const OPEN_FRAMES = COLUMNS * ROWS - OPEN_FRAME

/** The frame of the door sheet shown `tick` ticks after START. */
export function doorFrame(tick: number): number {
  return tick < OPEN_FRAME ? tick : OPEN_FRAME + ((tick - OPEN_FRAME) % OPEN_FRAMES)
}

/** Where a frame sits in the sheet, as a CSS `background-position` for a box the size of one frame. */
export function doorPosition(frame: number): string {
  const column = frame % COLUMNS
  const row = Math.floor(frame / COLUMNS)
  return `${(column * 100) / (COLUMNS - 1)}% ${(row * 100) / (ROWS - 1)}%`
}

let arriving = false

/** Whether this page was reached through the doors, so it starts black and fades in. */
export function useArrival(): boolean {
  const [arrived] = useState(() => arriving)
  useEffect(() => {
    arriving = false
  }, [])
  return arrived
}

export type DoorPhase = 'closed' | 'opening' | 'entering'

/** The way through the doors. `open` starts it; it ends on the map. Leaving the menu stops it. */
export function useDoorEntry(): { phase: DoorPhase; frame: number; open: () => void } {
  const [tick, setTick] = useState<number | null>(null)

  useEffect(() => {
    if (tick === null) return
    const timer =
      tick < ENTER_TICK
        ? setTimeout(() => setTick(tick + 1), DOOR_TICK_MS)
        : setTimeout(() => {
            arriving = true
            navigate('/map')
          }, ENTER_MS)
    return () => clearTimeout(timer)
  }, [tick])

  return {
    phase: tick === null ? 'closed' : tick < ENTER_TICK ? 'opening' : 'entering',
    // The doors hold still during the walk in.
    frame: doorFrame(Math.min(tick ?? 0, ENTER_TICK)),
    // A second press does not start over.
    open: () => setTick((current) => current ?? 0),
  }
}
