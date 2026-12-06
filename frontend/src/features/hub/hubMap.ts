/**
 * The drawn map of the Hub: its picture and the rooms drawn on it. It is the design mockup's
 * stand-in, not the venue. A new picture needs only this file: its size and where the rooms are.
 */
export const HUB_MAP = { image: '/assets/maps/hub.png', width: 500, height: 440 }

export interface Room {
  /** The middle of the room's floor, in the units of `HUB_MAP`'s size. */
  x: number
  y: number
  /** Where the room's name goes. */
  label: 'below' | 'left'
  /** The boss whose spot stands here. */
  boss: string
}

export const ROOMS: Room[] = [
  { x: 428, y: 192, label: 'left', boss: 'intellij-idea' },
  { x: 180, y: 64, label: 'below', boss: 'webstorm' },
  { x: 88, y: 184, label: 'below', boss: 'pycharm' },
  { x: 260, y: 352, label: 'left', boss: 'clion' },
  { x: 372, y: 276, label: 'below', boss: 'rustrover' },
]
