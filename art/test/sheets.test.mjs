// Checks the sprites that are committed and shipped, whether they hold
// placeholders or real art.

import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { test } from 'node:test'
import { ICONS } from '../icons.config.mjs'
import { crop, decodePng, isFullyTransparent } from '../lib/image.mjs'
import { ICON_FILE, SILHOUETTE_FILE } from '../lib/icons.mjs'
import { animationsOf, buildSprites, SHEET_DATA, SHEET_IMAGE } from '../lib/pack.mjs'
import { FRAMES_DIR, SPRITES_DIR } from '../lib/paths.mjs'
import { drawPlaceholder } from '../lib/placeholder.mjs'
import config from '../sprites.config.mjs'

const REBUILD = 'run `npm run build` in art/ and commit the result'

const built = new Map(
  buildSprites({ framesDir: FRAMES_DIR, config, placeholder: drawPlaceholder }).map((sheet) => [sheet.sprite.name, sheet]),
)

/** The boss ids of the API contract, from the table in the question files' README. */
function bossIds() {
  const readme = readFileSync(new URL('../../backend/data/questions/README.md', import.meta.url), 'utf8')
  return Array.from(readme.matchAll(/^\| [^|`]+ \| `([a-z0-9-]+)` \|$/gm), (row) => row[1])
}

test('every boss, player color and the flag has a sprite', () => {
  const sprites = (kind) => config.sprites.filter((sprite) => sprite.kind === kind)

  assert.equal(bossIds().length, 5, 'could not read the boss ids from backend/data/questions/README.md')
  // The app looks a boss sprite up by the boss id, so the names must match.
  assert.deepEqual(
    sprites('boss').map((sprite) => [sprite.name, sprite.output]),
    bossIds().map((id) => [id, `bosses/${id}`]),
  )
  assert.equal(sprites('player').length, 5)
  assert.deepEqual(
    sprites('flag').map((sprite) => sprite.name),
    ['flags'],
  )
})

test('every sprite has a folder to drop its frames in', () => {
  for (const { name } of config.sprites) assert.ok(existsSync(join(FRAMES_DIR, name)), `art/frames/${name} is missing`)
})

test('the sprite folder holds one sheet and its data for each sprite, and two icons for each boss with an icon', () => {
  const files = readdirSync(SPRITES_DIR, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
    .map((entry) => relative(SPRITES_DIR, join(entry.parentPath, entry.name)).split(sep).join('/'))

  const expected = config.sprites.flatMap((sprite) => [
    `${sprite.output}/${SHEET_DATA}`,
    `${sprite.output}/${SHEET_IMAGE}`,
    ...(sprite.name in ICONS ? [`${sprite.output}/${ICON_FILE}`, `${sprite.output}/${SILHOUETTE_FILE}`] : []),
  ])
  assert.deepEqual(files.sort(), expected.sort())
})

for (const sprite of config.sprites) {
  const kind = config.kinds[sprite.kind]
  const read = (file) => readFileSync(join(SPRITES_DIR, sprite.output, file))

  test(`${sprite.output}: the sheet matches its frame data`, () => {
    const data = JSON.parse(read(SHEET_DATA))
    const image = decodePng(read(data.image))

    assert.equal(data.frameWidth, kind.frameSize)
    assert.equal(data.frameHeight, kind.frameSize)
    assert.equal(image.width, data.columns * data.frameWidth)
    assert.equal(image.height, data.rows * data.frameHeight)
    assert.ok(image.width <= 4096 && image.height <= 4096, 'too large for phones')

    const animations = Object.entries(data.animations)
    assert.deepEqual(
      animations.map(([name]) => name),
      Object.keys(animationsOf(sprite, kind)),
    )
    assert.deepEqual(
      animations.map(([, animation]) => animation.row),
      Array.from({ length: data.rows }, (_, row) => row),
    )
    assert.equal(data.columns, Math.max(...animations.map(([, animation]) => animation.frames)))

    for (const [name, { row, frames, fps, loop, placeholder }] of animations) {
      assert.ok(Number.isInteger(frames) && frames >= 1 && frames <= config.maxFrames, `${name}: ${frames} frames`)
      assert.ok(fps > 0, `${name}: fps`)
      assert.equal(typeof loop, 'boolean')
      assert.equal(typeof placeholder, 'boolean')
      for (let column = 0; column < data.columns; column++) {
        const cell = crop(image, column * data.frameWidth, row * data.frameHeight, data.frameWidth, data.frameHeight)
        assert.equal(isFullyTransparent(cell), column >= frames, `${name}: wrong content in column ${column}`)
      }
    }
  })

  test(`${sprite.output}: the committed files are up to date`, () => {
    const sheet = built.get(sprite.name)
    const image = decodePng(read(SHEET_IMAGE))

    assert.deepEqual(JSON.parse(read(SHEET_DATA)), sheet.data, REBUILD)
    assert.deepEqual([image.width, image.height], [sheet.image.width, sheet.image.height], REBUILD)
    assert.ok(image.data.equals(sheet.image.data), `${sprite.output}: the pixels differ, ${REBUILD}`)
  })

  test(`${sprite.output}: every placeholder animation moves`, () => {
    for (const [name, { loop }] of Object.entries(kind.animations)) {
      const frames = drawPlaceholder(sprite, name)
      assert.ok(frames.length > 1, `${name}: a single frame`)
      // In a loop the last frame is also followed by the first.
      const last = loop ? frames.length : frames.length - 1
      for (let i = 0; i < last; i++) {
        const next = frames[(i + 1) % frames.length]
        assert.ok(!frames[i].data.equals(next.data), `${name}: frames ${i} and ${(i + 1) % frames.length} are the same`)
      }
    }
  })
}
