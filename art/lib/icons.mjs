// Boss icons: the head alone, and its silhouette. Integer math only, like image.mjs.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createImage, crop, decodePng, encodePng, enlarge, fitToFrame, paste, shrink } from './image.mjs'

export const ICON_FILE = 'icon.png'
export const SILHOUETTE_FILE = 'icon-dark.png'

/** Alpha from which a pixel counts as part of the shape in a silhouette. */
const SOLID = 128

/**
 * Cuts `box` out of a frame and puts it in the middle of a square `size` pixels wide,
 * with a small margin. Colours stay as they are; only the size changes.
 */
export function headIcon(frame, box, size, margin, scrap, round = false) {
  const [x, y, width, height] = box
  const cut = crop(frame, x, y, width, height)
  const head = dropScraps(round ? roundOff(cut) : cut, scrap)
  const edge = Math.ceil(Math.max(width, height) * (1 + 2 * margin))
  const square = createImage(edge, edge)
  paste(square, head, Math.floor((edge - width) / 2), Math.floor((edge - height) / 2))
  return resize(square, size)
}

/** Clears what lies outside the oval that fits the image, so a bust ends in a curve and not a straight cut. */
function roundOff(image) {
  const { width, height } = image
  const result = createImage(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Distance from the middle in half widths and half heights, scaled by 2 so it stays whole.
      const dx = 2 * x + 1 - width
      const dy = 2 * y + 1 - height
      if (dx * dx * height * height + dy * dy * width * width > width * width * height * height) continue
      const at = (y * width + x) * 4
      image.data.copy(result.data, at, at, at + 4)
    }
  }
  return result
}

/**
 * Clears every piece of the picture that is much smaller than the biggest one. A cut through a frame
 * leaves bits of what was next to the head, and those would show in the icon and in its silhouette.
 */
export function dropScraps(image, scrap) {
  const { width, height } = image
  const piece = new Int32Array(width * height).fill(-1)
  const sizes = []
  for (let start = 0; start < piece.length; start++) {
    if (piece[start] !== -1 || image.data[start * 4 + 3] < SOLID) continue
    const id = sizes.length
    let count = 0
    const stack = [start]
    piece[start] = id
    while (stack.length > 0) {
      const at = stack.pop()
      count++
      const x = at % width
      const y = (at - x) / width
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const next = ny * width + nx
        if (piece[next] !== -1 || image.data[next * 4 + 3] < SOLID) continue
        piece[next] = id
        stack.push(next)
      }
    }
    sizes.push(count)
  }
  const biggest = Math.max(0, ...sizes)
  const result = createImage(width, height)
  for (let at = 0; at < piece.length; at++) {
    if (piece[at] === -1 || sizes[piece[at]] < biggest * scrap) continue
    image.data.copy(result.data, at * 4, at * 4, at * 4 + 4)
  }
  return result
}

/** A square image to `size`, shrunk smoothly or enlarged whole and then shrunk, so edges stay even. */
function resize(square, size) {
  if (square.width === size) return square
  if (square.width > size) return shrink(square, size, size)
  const factor = Math.ceil(size / square.width)
  const big = enlarge(square, factor)
  return big.width === size ? big : shrink(big, size, size)
}

/**
 * The shape of an icon in black, with a one pixel line of `edge` colour around it. Edges are hard:
 * a pixel is in the shape or it is not, which keeps the file small and the outline clean. Holes
 * inside the shape are filled, so the face shows no features.
 */
export function silhouetteOf(icon, edge) {
  const { width, height } = icon
  const solid = filled(icon)
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height && solid[y * width + x] === 1
  const result = createImage(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4
      if (inside(x, y)) {
        result.data[o + 3] = 255
      } else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) {
        result.data[o] = edge[0]
        result.data[o + 1] = edge[1]
        result.data[o + 2] = edge[2]
        result.data[o + 3] = 255
      }
    }
  }
  return result
}

/** 1 for each pixel in the shape: the solid ones, and any hole the outside cannot reach. */
function filled(icon) {
  const { width, height } = icon
  const shape = new Uint8Array(width * height)
  for (let at = 0; at < shape.length; at++) shape[at] = icon.data[at * 4 + 3] >= SOLID ? 1 : 0
  const outside = new Uint8Array(width * height)
  const stack = []
  const reach = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const at = y * width + x
    if (shape[at] === 1 || outside[at] === 1) return
    outside[at] = 1
    stack.push(at)
  }
  for (let x = 0; x < width; x++) reach(x, 0), reach(x, height - 1)
  for (let y = 0; y < height; y++) reach(0, y), reach(width - 1, y)
  while (stack.length > 0) {
    const at = stack.pop()
    const x = at % width
    const y = (at - x) / width
    reach(x - 1, y), reach(x + 1, y), reach(x, y - 1), reach(x, y + 1)
  }
  return shape.map((on, at) => (on === 1 || outside[at] === 0 ? 1 : 0))
}

/**
 * Builds the icon and silhouette of every boss in `icons` that has a first `idle` frame.
 * @returns {{ id: string, icon: import('./image.mjs').Image, silhouette: import('./image.mjs').Image }[]}
 */
export function buildIcons({ framesDir, icons, size, margin, scrap, edge, frameSize = 256 }) {
  // Art arrives piece by piece: a boss whose first idle frame is not there yet has no icon yet.
  const ready = Object.entries(icons).filter(([id]) => existsSync(join(framesDir, id, 'idle-0.png')))
  return ready.map(([id, { box, round }]) => {
    const frame = fitToFrame(decodePng(readFileSync(join(framesDir, id, 'idle-0.png'))), frameSize, frameSize)
    const icon = headIcon(frame, box, size, margin, scrap, round)
    return { id, icon, silhouette: silhouetteOf(icon, edge) }
  })
}

/** Writes each boss's two files next to its sheet. Returns the ids whose files changed. */
export function writeIcons(built, outDir, sprites) {
  const changed = []
  for (const { id, icon, silhouette } of built) {
    const dir = join(outDir, sprites.find((sprite) => sprite.name === id).output)
    mkdirSync(dir, { recursive: true })
    let touched = false
    for (const [file, image] of [[ICON_FILE, icon], [SILHOUETTE_FILE, silhouette]]) {
      if (samePixels(join(dir, file), image)) continue
      writeFileSync(join(dir, file), encodePng(image))
      touched = true
    }
    if (touched) changed.push(id)
  }
  return changed
}

function samePixels(path, image) {
  try {
    const current = decodePng(readFileSync(path))
    return current.width === image.width && current.height === image.height && current.data.equals(image.data)
  } catch {
    return false
  }
}
