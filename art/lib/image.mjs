// Small RGBA image helpers. All math is on integers, so every machine produces
// the same pixels.

import { PNG } from 'pngjs'

/** @typedef {{ width: number, height: number, data: Buffer }} Image */

/** A fully transparent image. */
export function createImage(width, height) {
  return { width, height, data: Buffer.alloc(width * height * 4) }
}

/** @returns {Image} */
export function decodePng(buffer) {
  const { width, height, data } = PNG.sync.read(buffer)
  return { width, height, data }
}

/** @param {Image} image */
export function encodePng(image) {
  const png = new PNG({ width: image.width, height: image.height })
  image.data.copy(png.data)
  // Sprites repeat whole runs of pixels. No row filter and the full deflate
  // search make their sheets several times smaller than the library's defaults.
  return PNG.sync.write(png, { filterType: 0, deflateStrategy: 0, deflateLevel: 9 })
}

/** Copies `source` over `target` with its top left corner at (x, y). */
export function paste(target, source, x, y) {
  for (let row = 0; row < source.height; row++) {
    const from = row * source.width * 4
    source.data.copy(target.data, ((y + row) * target.width + x) * 4, from, from + source.width * 4)
  }
}

/** Cuts a rectangle out of an image. */
export function crop(image, x, y, width, height) {
  const result = createImage(width, height)
  for (let row = 0; row < height; row++) {
    const from = ((y + row) * image.width + x) * 4
    image.data.copy(result.data, row * width * 4, from, from + width * 4)
  }
  return result
}

export function isFullyTransparent(image) {
  for (let i = 3; i < image.data.length; i += 4) {
    if (image.data[i] !== 0) return false
  }
  return true
}

export function isFullyOpaque(image) {
  for (let i = 3; i < image.data.length; i += 4) {
    if (image.data[i] !== 255) return false
  }
  return true
}

/**
 * Fits a whole image into a frame, keeping its aspect ratio, centered
 * horizontally and standing on the bottom edge. Small images grow by a whole
 * factor so pixel art stays sharp; large ones are shrunk smoothly.
 */
export function fitToFrame(image, frameWidth, frameHeight) {
  const { width, height } = image
  let scaled
  if (width <= frameWidth && height <= frameHeight) {
    scaled = enlarge(image, Math.min(Math.floor(frameWidth / width), Math.floor(frameHeight / height)))
  } else if (frameWidth * height <= frameHeight * width) {
    scaled = shrink(image, frameWidth, Math.max(1, divideRounded(height * frameWidth, width)))
  } else {
    scaled = shrink(image, Math.max(1, divideRounded(width * frameHeight, height)), frameHeight)
  }
  const frame = createImage(frameWidth, frameHeight)
  paste(frame, scaled, Math.floor((frameWidth - scaled.width) / 2), frameHeight - scaled.height)
  return frame
}

function divideRounded(a, b) {
  return Math.floor((2 * a + b) / (2 * b))
}

/** Nearest neighbour scaling by a whole factor. */
export function enlarge(image, factor) {
  if (factor === 1) return image
  const result = createImage(image.width * factor, image.height * factor)
  for (let y = 0; y < result.height; y++) {
    for (let x = 0; x < result.width; x++) {
      const from = (Math.floor(y / factor) * image.width + Math.floor(x / factor)) * 4
      image.data.copy(result.data, (y * result.width + x) * 4, from, from + 4)
    }
  }
  return result
}

/**
 * Area average scaling. Colors are weighted by alpha, so the invisible color of
 * transparent pixels does not bleed into the edges.
 */
export function shrink(image, width, height) {
  const result = createImage(width, height)
  const columns = overlaps(image.width, width)
  const rows = overlaps(image.height, height)
  const totalWeight = image.width * image.height

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let red = 0
      let green = 0
      let blue = 0
      let alpha = 0
      for (const [sourceY, weightY] of rows[y]) {
        for (const [sourceX, weightX] of columns[x]) {
          const i = (sourceY * image.width + sourceX) * 4
          const weightedAlpha = image.data[i + 3] * weightX * weightY
          red += image.data[i] * weightedAlpha
          green += image.data[i + 1] * weightedAlpha
          blue += image.data[i + 2] * weightedAlpha
          alpha += weightedAlpha
        }
      }
      if (alpha === 0) continue
      const o = (y * width + x) * 4
      result.data[o] = divideRounded(red, alpha)
      result.data[o + 1] = divideRounded(green, alpha)
      result.data[o + 2] = divideRounded(blue, alpha)
      result.data[o + 3] = divideRounded(alpha, totalWeight)
    }
  }
  return result
}

/**
 * For each target pixel along one axis, the source pixels it covers and by how
 * much. Both axes are measured in units of 1 / (from * to), so a source pixel
 * is `to` units long and a target pixel is `from` units long.
 */
function overlaps(from, to) {
  return Array.from({ length: to }, (_, target) => {
    const start = target * from
    const end = start + from
    const covered = []
    for (let source = Math.floor(start / to); source * to < end; source++) {
      covered.push([source, Math.min((source + 1) * to, end) - Math.max(source * to, start)])
    }
    return covered
  })
}
