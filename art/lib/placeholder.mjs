// Stand-in art for animations that have no real frames yet. Everything is drawn
// on a 32x32 canvas; the packer scales it up to the sprite's frame size.

import { createImage } from './image.mjs'

const CANVAS = 32

const DARK = '#1e1f26'
const BLACK = '#000000'
const WHITE = '#ffffff'
const RED = '#e5484d'
const GOLD = '#f5b400'
const SKIN = '#f1c27d'

// Glyphs, 5 pixels high, for the initials on the boss tiles.
const FONT = {
  C: ['111', '100', '100', '100', '111'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '111'],
  L: ['100', '100', '100', '100', '111'],
  P: ['111', '101', '111', '100', '100'],
  R: ['110', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  W: ['10001', '10001', '10101', '10101', '01010'],
}

// One entry per frame of each animation.
const MOTION = {
  boss: {
    idle: [{ dy: 0 }, { dy: -1 }, { dy: -2 }, { dy: -1 }],
    attack: [
      { dy: -1, face: 'angry' },
      { dy: -3, face: 'angry' },
      { dy: 2, face: 'angry', spark: true },
      { dy: 0, face: 'angry' },
    ],
    hurt: [
      { dx: -3, face: 'dead', tint: WHITE },
      { dx: 3, face: 'dead', tint: RED },
      { dx: -1, face: 'angry', tint: RED },
    ],
    death: [
      { dy: 1, face: 'dead' },
      { dy: 4, face: 'dead', alpha: 220 },
      { dy: 8, face: 'dead', alpha: 170 },
      { dy: 13, face: 'dead', alpha: 110 },
    ],
  },
  player: {
    idle: [{ dy: 0 }, { dy: -1 }, { dy: -2 }, { dy: -1 }],
    attack: [{ dx: -1 }, { dx: 1, pose: 'strike' }, { dx: 1, dy: -1, pose: 'strike', spark: true }, { dx: 0 }],
    hurt: [
      { dx: -3, face: 'dead', tint: WHITE },
      { dx: -4, face: 'dead', tint: RED },
      { dx: -2, tint: RED },
    ],
    death: [
      { dx: -1, dy: 1, face: 'dead' },
      { dy: 4, face: 'dead' },
      { turned: true, dy: 6, face: 'dead' },
      { turned: true, dy: 6, face: 'dead', alpha: 140 },
    ],
    victory: [
      { pose: 'raised', dy: 0 },
      { pose: 'raised', dy: -2 },
      { pose: 'raised', dy: -3 },
      { pose: 'raised', dy: -1 },
    ],
  },
  flag: {
    neutral: [0, 1, 2, 3].map((phase) => ({ cloth: '#9aa4b2', top: 4, phase })),
    capture: [18, 13, 8, 4].map((top, phase) => ({ cloth: '#d9480f', top, phase })),
    held: [0, 1, 2, 3].map((phase) => ({ cloth: '#d9480f', top: 4, phase, emblem: 'stripe' })),
    own: [0, 1, 2, 3].map((phase) => ({ cloth: GOLD, top: 4, phase, emblem: 'cross' })),
  },
}

const PAINTERS = { boss: drawBoss, player: drawPlayer, flag: drawFlag }

/** The frames of one placeholder animation. */
export function drawPlaceholder(sprite, animation) {
  // A boss's second attack, its further hit reactions and its screen overlays (`...fx`) look like the
  // first attack and hit until they have art.
  const like = animation === 'special' || animation.endsWith('fx') ? 'attack' : animation.startsWith('hurt') ? 'hurt' : animation
  const frames = MOTION[sprite.kind]?.[like]
  if (!frames) throw new Error(`No placeholder for the "${animation}" animation of a ${sprite.kind}`)
  return frames.map((frame) => PAINTERS[sprite.kind](sprite, frame))
}

function drawBoss(sprite, { face = 'calm', spark, ...motion }) {
  const layer = createImage(CANVAS, CANVAS)
  const feature = FEATURES[sprite.feature]
  feature.behind?.(layer, sprite.color)

  rect(layer, 9, 28, 4, 2, DARK)
  rect(layer, 19, 28, 4, 2, DARK)
  rect(layer, 7, 10, 18, 18, DARK)
  rect(layer, 8, 11, 16, 16, sprite.color)

  for (const left of [10, 18]) {
    if (face === 'dead') {
      for (let i = 0; i < 3; i++) {
        dot(layer, left + i, 12 + i, DARK)
        dot(layer, left + 2 - i, 12 + i, DARK)
      }
    } else {
      rect(layer, left, 12, 4, 3, WHITE)
      rect(layer, left + 1, 13, 2, 2, DARK)
    }
  }
  if (face === 'angry') {
    rect(layer, 10, 11, 2, 1, DARK)
    rect(layer, 12, 12, 2, 1, DARK)
    rect(layer, 20, 11, 2, 1, DARK)
    rect(layer, 18, 12, 2, 1, DARK)
  }

  // A black square with the initials, like a product logo.
  rect(layer, 10, 17, 12, 9, BLACK)
  text(layer, 19, sprite.label, WHITE)
  feature.front?.(layer, sprite.color)

  const canvas = place(layer, motion)
  if (spark) {
    burst(canvas, 4, 28)
    burst(canvas, 27, 28)
  }
  return canvas
}

// The creature part of each boss.
const FEATURES = {
  mane: {
    behind(layer) {
      disc(layer, 15.5, 17, 11.5, '#e8912d')
      for (const [x, y] of [[6, 9], [4, 17], [6, 25], [25, 9], [27, 17], [25, 25], [11, 7], [20, 7]]) {
        disc(layer, x, y, 2.5, '#c86a1b')
      }
      rect(layer, 7, 4, 4, 4, '#c86a1b')
      rect(layer, 21, 4, 4, 4, '#c86a1b')
    },
  },
  claws: {
    behind(layer, color) {
      for (const y of [23, 26]) {
        rect(layer, 3, y, 4, 1, color)
        rect(layer, 25, y, 4, 1, color)
      }
      disc(layer, 3.5, 14.5, 3.5, color)
      disc(layer, 27.5, 14.5, 3.5, color)
      rect(layer, 3, 11, 2, 4, null)
      rect(layer, 27, 11, 2, 4, null)
      rect(layer, 4, 18, 3, 2, color)
      rect(layer, 25, 18, 3, 2, color)
    },
  },
  tail: {
    behind(layer) {
      for (const [x, y] of [[24, 27], [26, 26], [28, 24], [28, 22], [27, 20], [25, 19]]) {
        disc(layer, x, y, 1.8, '#f7d64a')
      }
    },
    front(layer) {
      rect(layer, 15, 26, 2, 3, RED)
      dot(layer, 14, 29, RED)
      dot(layer, 17, 29, RED)
    },
  },
  bulb: {
    behind(layer) {
      disc(layer, 15.5, 5.5, 4.5, '#ffd84d')
      rect(layer, 13, 8, 6, 2, '#9aa4b2')
      rect(layer, 15, 4, 2, 4, WHITE)
    },
    front(layer) {
      for (const [x, y] of [[7, 3], [8, 4], [9, 5], [24, 3], [23, 4], [22, 5]]) {
        dot(layer, x, y, '#ffd84d')
      }
    },
  },
  cloud: {
    behind(layer) {
      disc(layer, 10.5, 8, 3.5, '#c7d2e3')
      disc(layer, 15.5, 6, 4.5, '#c7d2e3')
      disc(layer, 21.5, 8, 3.5, '#c7d2e3')
      rect(layer, 8, 8, 16, 3, '#c7d2e3')
    },
    front(layer) {
      for (const [x, y] of [[29, 12], [28, 13], [27, 14], [26, 15], [27, 15], [28, 15], [27, 16], [26, 17], [25, 18]]) {
        dot(layer, x, y, '#fcf84a')
      }
    },
  },
}

function drawPlayer(sprite, { pose = 'rest', face = 'calm', spark, ...motion }) {
  const layer = createImage(CANVAS, CANVAS)
  const shirt = sprite.color
  const sleeve = darker(sprite.color)

  rect(layer, 12, 23, 3, 6, DARK)
  rect(layer, 17, 23, 3, 6, DARK)
  rect(layer, 11, 28, 4, 2, BLACK)
  rect(layer, 17, 28, 4, 2, BLACK)
  rect(layer, 11, 13, 10, 11, shirt)
  rect(layer, 11, 22, 10, 1, DARK)

  if (pose === 'raised') {
    for (const [x, shoulder] of [[6, 9], [23, 21]]) {
      rect(layer, shoulder, 14, 2, 3, sleeve)
      rect(layer, x, 7, 3, 10, sleeve)
      rect(layer, x, 4, 3, 3, SKIN)
    }
  } else {
    rect(layer, 8, 14, 3, 8, sleeve)
    rect(layer, 8, 22, 3, 2, SKIN)
    if (pose === 'strike') {
      rect(layer, 21, 15, 7, 3, sleeve)
      rect(layer, 28, 15, 2, 3, SKIN)
    } else {
      rect(layer, 21, 14, 3, 8, sleeve)
      rect(layer, 21, 22, 3, 2, SKIN)
    }
  }

  disc(layer, 15.5, 8.5, 4.8, SKIN)
  rect(layer, 11, 3, 10, 3, sleeve)
  rect(layer, 10, 6, 12, 1, sleeve)
  for (const x of [13, 18]) {
    if (face === 'dead') {
      dot(layer, x - 1, 8, DARK)
      dot(layer, x, 9, DARK)
      dot(layer, x + 1, 10, DARK)
      dot(layer, x + 1, 8, DARK)
      dot(layer, x - 1, 10, DARK)
    } else {
      rect(layer, x, 8, 1, 2, DARK)
    }
  }

  const canvas = place(layer, motion)
  if (spark) burst(canvas, 29, 11)
  return canvas
}

function drawFlag(sprite, { cloth, top, phase, emblem }) {
  const canvas = createImage(CANVAS, CANVAS)
  const wave = [0, 0, 1, 1, 2, 2, 1, 1]
  const offset = (column) => wave[(column + wave.length - phase * 2) % wave.length]
  for (let column = 0; column < 18; column++) {
    rect(canvas, 9 + column, top + offset(column), 1, 10, cloth)
  }
  // The emblem moves with the middle of the cloth, so the wave does not bend it.
  const middle = top + offset(9)
  if (emblem === 'stripe') rect(canvas, 14, middle + 4, 8, 2, DARK)
  if (emblem === 'cross') {
    rect(canvas, 15, middle + 4, 6, 2, WHITE)
    rect(canvas, 17, middle + 2, 2, 6, WHITE)
  }
  rect(canvas, 7, 3, 2, 26, '#7a5230')
  disc(canvas, 7.5, 2.5, 1.6, GOLD)
  rect(canvas, 3, 28, 10, 2, DARK)
  return canvas
}

/** Copies a drawn character onto a frame: turned on its side, moved, tinted or faded. */
function place(layer, { dx = 0, dy = 0, turned = false, tint, alpha = 255 }) {
  const canvas = createImage(CANVAS, CANVAS)
  const tintColor = tint && rgb(tint)
  for (let y = 0; y < CANVAS; y++) {
    for (let x = 0; x < CANVAS; x++) {
      const from = (y * CANVAS + x) * 4
      if (layer.data[from + 3] === 0) continue
      const targetX = (turned ? CANVAS - 1 - y : x) + dx
      const targetY = (turned ? x : y) + dy
      if (targetX < 0 || targetX >= CANVAS || targetY < 0 || targetY >= CANVAS) continue
      const to = (targetY * CANVAS + targetX) * 4
      for (let channel = 0; channel < 3; channel++) {
        const value = layer.data[from + channel]
        canvas.data[to + channel] = tintColor ? (value + tintColor[channel]) >> 1 : value
      }
      canvas.data[to + 3] = Math.floor((layer.data[from + 3] * alpha) / 255)
    }
  }
  return canvas
}

function burst(image, x, y) {
  rect(image, x - 2, y, 5, 1, '#fcf84a')
  rect(image, x, y - 2, 1, 5, '#fcf84a')
  dot(image, x, y, WHITE)
}

/** Paints one pixel. A null color erases it. */
function dot(image, x, y, color) {
  if (x < 0 || x >= image.width || y < 0 || y >= image.height) return
  const pixel = color === null ? [0, 0, 0, 0] : [...rgb(color), 255]
  image.data.set(pixel, (y * image.width + x) * 4)
}

function rect(image, left, top, width, height, color) {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) dot(image, x, y, color)
  }
}

function disc(image, centerX, centerY, radius, color) {
  for (let y = Math.floor(centerY - radius); y <= Math.ceil(centerY + radius); y++) {
    for (let x = Math.floor(centerX - radius); x <= Math.ceil(centerX + radius); x++) {
      if ((x - centerX) ** 2 + (y - centerY) ** 2 <= radius ** 2) dot(image, x, y, color)
    }
  }
}

/** Writes letters centered on the canvas, 2 pixels apart. */
function text(image, top, letters, color) {
  const glyphs = Array.from(letters, (letter) => {
    if (!FONT[letter]) throw new Error(`The placeholder font has no letter "${letter}"`)
    return FONT[letter]
  })
  const width = glyphs.reduce((sum, glyph) => sum + glyph[0].length + 2, -2)
  let left = Math.floor((CANVAS - width) / 2)
  for (const glyph of glyphs) {
    glyph.forEach((line, y) => {
      Array.from(line).forEach((bit, x) => {
        if (bit === '1') dot(image, left + x, top + y, color)
      })
    })
    left += glyph[0].length + 2
  }
}

function rgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function darker(hex) {
  return `#${rgb(hex).map((channel) => Math.floor((channel * 2) / 3).toString(16).padStart(2, '0')).join('')}`
}
