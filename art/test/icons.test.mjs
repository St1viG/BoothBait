// Checks the boss icons that are committed and shipped, and the code that cuts them.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { ICON_MARGIN, ICON_SIZE, ICONS, SCRAP, SILHOUETTE_EDGE } from '../icons.config.mjs'
import { createImage, decodePng } from '../lib/image.mjs'
import { buildIcons, dropScraps, headIcon, ICON_FILE, silhouetteOf, SILHOUETTE_FILE } from '../lib/icons.mjs'
import { FRAMES_DIR, SPRITES_DIR } from '../lib/paths.mjs'
import config from '../sprites.config.mjs'

const REBUILD = 'run `npm run build` in art/ and commit the result'

const built = buildIcons({ framesDir: FRAMES_DIR, icons: ICONS, size: ICON_SIZE, margin: ICON_MARGIN, scrap: SCRAP, edge: SILHOUETTE_EDGE })
const outputOf = (id) => config.sprites.find((sprite) => sprite.name === id).output

function pixels(image) {
  let count = 0
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i] !== 0) count++
  return count
}

test('every boss with art has an icon, and a boss without art has none', () => {
  const ids = Object.keys(ICONS)
  assert.deepEqual(ids.toSorted(), ['clion', 'intellij-idea', 'pycharm', 'webstorm'])
  for (const id of ids) assert.ok(config.sprites.some((sprite) => sprite.name === id && sprite.kind === 'boss'), `${id} is not a boss sprite`)
})

test('the committed icons are what the frames build', () => {
  for (const { id, icon, silhouette } of built) {
    for (const [file, image] of [[ICON_FILE, icon], [SILHOUETTE_FILE, silhouette]]) {
      const path = join(SPRITES_DIR, outputOf(id), file)
      assert.ok(existsSync(path), `${path} is missing: ${REBUILD}`)
      const shipped = decodePng(readFileSync(path))
      assert.equal(shipped.width, image.width)
      assert.equal(shipped.height, image.height)
      assert.ok(shipped.data.equals(image.data), `${id}/${file} is out of date: ${REBUILD}`)
    }
  }
})

test('an icon is a square with a head in it', () => {
  for (const { id, icon } of built) {
    assert.equal(icon.width, ICON_SIZE, id)
    assert.equal(icon.height, ICON_SIZE, id)
    assert.ok(pixels(icon) > ICON_SIZE * ICON_SIZE * 0.2, `${id}'s head is lost in its icon`)
    // The border is empty, so the head never touches the edge of its square.
    for (let i = 0; i < ICON_SIZE; i++) {
      for (const [x, y] of [[i, 0], [i, ICON_SIZE - 1], [0, i], [ICON_SIZE - 1, i]]) {
        assert.equal(icon.data[(y * ICON_SIZE + x) * 4 + 3], 0, `${id}'s head touches the edge at ${x}, ${y}`)
      }
    }
  }
})

test('a silhouette is only black and its edge, and no smaller than the head', () => {
  for (const { id, icon, silhouette } of built) {
    const colours = new Set()
    for (let i = 0; i < silhouette.data.length; i += 4) {
      if (silhouette.data[i + 3] === 0) continue
      assert.equal(silhouette.data[i + 3], 255, `${id} has a soft edge`)
      colours.add(`${silhouette.data[i]},${silhouette.data[i + 1]},${silhouette.data[i + 2]}`)
    }
    assert.deepEqual([...colours].toSorted(), ['0,0,0', SILHOUETTE_EDGE.join(',')].toSorted(), id)
    assert.ok(pixels(silhouette) >= pixels(icon) * 0.9, `${id}'s silhouette lost its shape`)
  }
})

test('a silhouette has no holes, so a face shows no features', () => {
  const ring = createImage(9, 9)
  for (let y = 1; y < 8; y++) for (let x = 1; x < 8; x++) if (x === 1 || y === 1 || x === 7 || y === 7) ring.data.set([200, 50, 50, 255], (y * 9 + x) * 4)
  const result = silhouetteOf(ring, [1, 2, 3])
  assert.equal(result.data[(4 * 9 + 4) * 4 + 3], 255, 'the middle of the ring is empty')
  assert.deepEqual([...result.data.subarray((4 * 9 + 4) * 4, (4 * 9 + 4) * 4 + 3)], [0, 0, 0])
})

test('a small piece next to the head is dropped, a second head is kept', () => {
  const image = createImage(30, 10)
  const fill = (x0, x1, y0, y1) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) image.data.set([9, 9, 9, 255], (y * 30 + x) * 4)
  }
  fill(0, 10, 0, 10) // a head
  fill(14, 24, 0, 10) // another head
  fill(27, 29, 4, 6) // a spark
  const result = dropScraps(image, 0.1)
  assert.equal(result.data[(5 * 30 + 5) * 4 + 3], 255)
  assert.equal(result.data[(5 * 30 + 18) * 4 + 3], 255)
  assert.equal(result.data[(5 * 30 + 27) * 4 + 3], 0)
})

test('a small head is enlarged to the size of the icon', () => {
  const frame = createImage(256, 256)
  for (let y = 100; y < 120; y++) for (let x = 100; x < 120; x++) frame.data.set([10, 20, 30, 255], (y * 256 + x) * 4)
  const icon = headIcon(frame, [100, 100, 20, 20], 64, 0.1, 0.1)
  assert.equal(icon.width, 64)
  assert.ok(pixels(icon) > 64 * 64 * 0.5)
})
