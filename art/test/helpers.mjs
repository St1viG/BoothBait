import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createImage, encodePng } from '../lib/image.mjs'

/** A folder that is removed when the test ends. */
export function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'boothbait-art-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

export function writeFile(root, path, contents) {
  const target = join(root, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, contents)
}

export function writeFrame(root, path, image) {
  writeFile(root, path, encodePng(image))
}

/** An image of one color, except for one transparent pixel in the top left corner. */
export function frame(width, height, [red, green, blue] = [200, 0, 0]) {
  const image = solid(width, height, [red, green, blue, 255])
  image.data.fill(0, 0, 4)
  return image
}

export function solid(width, height, pixel) {
  const image = createImage(width, height)
  for (let i = 0; i < image.data.length; i += 4) image.data.set(pixel, i)
  return image
}

export function pixelAt(image, x, y) {
  const i = (y * image.width + x) * 4
  return [...image.data.subarray(i, i + 4)]
}
