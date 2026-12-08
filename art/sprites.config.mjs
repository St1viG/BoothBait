// Which sprites exist, their frame sizes and their animations. Change fps or
// loop here, then run `npm run build`.

/** Longest animation. At the largest frame size this keeps a sheet 4096 px wide, which phones can load. */
export const MAX_FRAMES = 16

// The order of the animations is the order of the rows in a sheet.
export const KINDS = {
  boss: {
    frameSize: 256,
    animations: {
      idle: { fps: 6, loop: true },
      attack: { fps: 10, loop: false },
      hurt: { fps: 10, loop: false },
      death: { fps: 8, loop: false },
    },
  },
  player: {
    frameSize: 192,
    animations: {
      idle: { fps: 6, loop: true },
      attack: { fps: 10, loop: false },
      hurt: { fps: 10, loop: false },
      death: { fps: 8, loop: false },
      victory: { fps: 8, loop: true },
    },
  },
  flag: {
    frameSize: 128,
    animations: {
      neutral: { fps: 6, loop: true },
      capture: { fps: 8, loop: false },
      held: { fps: 6, loop: true },
      own: { fps: 6, loop: true },
    },
  },
}

// `name` is the folder under `frames/`, `output` the folder under
// `frontend/public/assets/sprites/`. `color`, `label` and `feature` are only
// used to draw placeholders. `animations` changes the settings of the kind for
// one sprite, or adds an animation that only this sprite has. A boss is named by its boss id, as listed in
// `backend/data/questions/README.md`, so the app finds its sprite by that id.
export const SPRITES = [
  {
    name: 'clion', kind: 'boss', output: 'bosses/clion', color: '#12b5a6', label: 'CL', feature: 'mane',
    // The three headed lion. `attack` is its stomp and `special` its scream, both
    // thinned to 16 frames and played in 2 seconds. It has one hit reaction per
    // head: `hurt` is the centre one, then `hurtleft` and `hurtright`.
    animations: {
      idle: { fps: 10 },
      attack: { fps: 8 },
      special: { fps: 8, loop: false },
      hurt: { fps: 15 },
      hurtleft: { fps: 15, loop: false },
      hurtright: { fps: 15, loop: false },
      death: { fps: 12 },
    },
  },
  { name: 'rustrover', kind: 'boss', output: 'bosses/rustrover', color: '#f26522', label: 'RR', feature: 'claws' },
  {
    name: 'pycharm', kind: 'boss', output: 'bosses/pycharm', color: '#2fbf62', label: 'PC', feature: 'tail',
    // The cobra. `attack` is its bite and `special` its venom spit. `bitefx` and
    // `spitfx` are what those throw over the whole screen.
    animations: {
      idle: { fps: 6 },
      attack: { fps: 12 },
      special: { fps: 10, loop: false },
      hurt: { fps: 12 },
      bitefx: { fps: 12, loop: false },
      spitfx: { fps: 8, loop: false },
      death: { fps: 12 },
    },
  },
  {
    name: 'intellij-idea', kind: 'boss', output: 'bosses/intellij-idea', color: '#fe2857', label: 'IJ', feature: 'bulb',
    // The twin dragons: idle and hurt are drawn for 12 fps. The attacks are every
    // third frame of 4 second ones, played in 2 seconds. `special` is the second
    // dragon's attack.
    animations: {
      idle: { fps: 12 },
      attack: { fps: 8 },
      special: { fps: 8, loop: false },
      hurt: { fps: 12 },
      death: { fps: 12 },
    },
  },
  {
    name: 'webstorm', kind: 'boss', output: 'bosses/webstorm', color: '#087cfa', label: 'WS', feature: 'cloud',
    // The Storm Wizard.
    animations: { attack: { fps: 8 }, hurt: { fps: 12 }, death: { fps: 12 } },
  },
  { name: 'red', kind: 'player', output: 'player/red', color: '#e5484d' },
  { name: 'blue', kind: 'player', output: 'player/blue', color: '#3e63dd' },
  { name: 'green', kind: 'player', output: 'player/green', color: '#30a46c' },
  { name: 'yellow', kind: 'player', output: 'player/yellow', color: '#f5c518' },
  { name: 'purple', kind: 'player', output: 'player/purple', color: '#8e4ec6' },
  { name: 'flags', kind: 'flag', output: 'flags' },
]

export default { maxFrames: MAX_FRAMES, kinds: KINDS, sprites: SPRITES }
