/**
 * The drawn map of the Hub: its picture and the rooms drawn on it. The picture is the demo's own
 * four-realm map. A new picture needs only this file and the aspect ratio in `hub.css`: its size and
 * where the rooms are.
 */
export const HUB_MAP = { image: '/assets/maps/hub.webp', width: 1200, height: 896 }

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
  // The lava realm, south east.
  { x: 910, y: 650, label: 'left', boss: 'intellij-idea' },
  // The storm realm, north east, at the foot of its tower.
  { x: 880, y: 380, label: 'left', boss: 'webstorm' },
  // The green realm, among the bones and the glowing mushrooms.
  { x: 300, y: 580, label: 'below', boss: 'pycharm' },
  // The dark mountain realm, north west.
  { x: 330, y: 270, label: 'below', boss: 'clion' },
  // The hut on the lake. RustRover is shelved, so the booth's spot takes this room.
  { x: 552, y: 600, label: 'below', boss: 'rustrover' },
]
