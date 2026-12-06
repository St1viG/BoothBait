import layout from '../../assets/bubbles/bubbles.json'
import { pickIndex } from '../../lib/bosses.ts'
import type { Side, TauntKind } from '../../lib/taunts.ts'

interface Picture {
  size: [number, number]
  /** x, y, width, height, in the picture's own pixels. */
  text_box: [number, number, number, number]
}

// The file's numbers are typed as plain lists.
const PICTURES = layout as unknown as Record<string, Picture>

const STYLES: Record<TauntKind, 'speech' | 'cloud' | 'shout'> = {
  start: 'speech',
  miss: 'speech',
  playerLow: 'cloud',
  bossLow: 'shout',
  spit: 'shout',
}

/** The type size in the picture's own pixels, and how wide a letter is next to it. */
const FONT = 24
const LETTER = 0.55
const LINE = 1.15

export interface Bubble {
  src: string
  width: number
  height: number
  box: [number, number, number, number]
  font: number
  /** Which side of the boss area it stands on, its tail pointing in towards the boss. */
  side: Side
  /** How long it stays, in milliseconds. */
  ms: number
}

function fits(text: string, box: Picture['text_box']): boolean {
  const perLine = Math.floor(box[2] / (FONT * LETTER))
  return Math.ceil(text.length / perLine) * FONT * LINE <= box[3]
}

/** The smallest bubble of the kind's style that holds the text, on the speaker's side or a random one. */
export function bubbleFor(kind: TauntKind, text: string, key: string, speaker?: Side): Bubble {
  const side = speaker ?? (pickIndex(`${key}:side`, 2) === 0 ? 'left' : 'right')
  const tail = side === 'left' ? 'bottom-right' : 'bottom-left'
  const name = (size: string) => `bubble-${STYLES[kind]}-${size}-${tail}`
  const size = ['S', 'M', 'L', 'XL'].find((candidate) => fits(text, PICTURES[name(candidate)]!.text_box)) ?? 'XL'
  const picture = PICTURES[name(size)]!
  return {
    src: `/assets/bubbles/${name(size)}.png`,
    width: picture.size[0],
    height: picture.size[1],
    box: picture.text_box,
    font: FONT,
    side,
    ms: 2600 + 30 * text.length,
  }
}
