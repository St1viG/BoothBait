import assert from 'node:assert/strict'
import { mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { crop, fitToFrame } from '../lib/image.mjs'
import { buildSprites, FrameError, writeSprites } from '../lib/pack.mjs'
import { frame, pixelAt, solid, tempDir, writeFile, writeFrame } from './helpers.mjs'

const SIZE = 8

const config = {
  maxFrames: 16,
  kinds: {
    boss: {
      frameSize: SIZE,
      animations: { idle: { fps: 6, loop: true }, attack: { fps: 10, loop: false } },
    },
  },
  sprites: [{ name: 'clion', kind: 'boss', output: 'bosses/clion' }],
}

const GREY = [90, 90, 90]
const placeholder = () => [frame(4, 4, GREY), frame(4, 4, GREY)]

function build(framesDir) {
  return buildSprites({ framesDir, config, placeholder })[0]
}

function cell(sheet, row, column) {
  return crop(sheet.image, column * SIZE, row * SIZE, SIZE, SIZE)
}

/** The red value in the middle of each frame in a row. */
function reds(sheet, row, count) {
  return Array.from({ length: count }, (_, column) => pixelAt(cell(sheet, row, column), 4, 4)[0])
}

test('an animation without art borrows the first idle frames, and stays marked as a placeholder', (t) => {
  const dir = tempDir(t)
  for (let i = 0; i < 6; i++) writeFrame(dir, `clion/idle-${i}.png`, frame(8, 8, [i * 10, 0, 0]))

  const sheet = build(dir)

  assert.deepEqual(sheet.data.animations.attack, { row: 1, frames: 4, fps: 10, loop: false, placeholder: true })
  assert.deepEqual(reds(sheet, 1, 4), [0, 10, 20, 30])
})

test('a sprite can change the speed of an animation and add one of its own', (t) => {
  const dir = tempDir(t)
  writeFrame(dir, 'clion/idle-0.png', frame(8, 8, [10, 0, 0]))
  writeFrame(dir, 'clion/special-0.png', frame(8, 8, [90, 0, 0]))
  const own = { ...config, sprites: [{ ...config.sprites[0], animations: { idle: { fps: 12 }, special: { fps: 8, loop: false } } }] }

  const [sheet] = buildSprites({ framesDir: dir, config: own, placeholder })

  assert.deepEqual(sheet.data.animations.idle, { row: 0, frames: 1, fps: 12, loop: true, placeholder: false })
  assert.deepEqual(sheet.data.animations.special, { row: 2, frames: 1, fps: 8, loop: false, placeholder: false })
  assert.deepEqual(reds(sheet, 2, 1), [90])
})

test('packs one row per animation, with frames in numeric order', (t) => {
  const dir = tempDir(t)
  for (let i = 0; i <= 10; i++) writeFrame(dir, `clion/idle-${i}.png`, frame(8, 8, [i * 10, 0, 0]))
  writeFrame(dir, 'clion/attack-0.png', frame(8, 8, [250, 0, 0]))

  const sheet = build(dir)

  assert.deepEqual(sheet.data, {
    image: 'sheet.png',
    frameWidth: 8,
    frameHeight: 8,
    columns: 11,
    rows: 2,
    animations: {
      idle: { row: 0, frames: 11, fps: 6, loop: true, placeholder: false },
      attack: { row: 1, frames: 1, fps: 10, loop: false, placeholder: false },
    },
  })
  assert.equal(sheet.image.width, 11 * SIZE)
  assert.equal(sheet.image.height, 2 * SIZE)
  assert.deepEqual(reds(sheet, 0, 11), [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
  assert.deepEqual(reds(sheet, 1, 1), [250])
})

test('accepts numbering from 1, zero padding and an upper case extension', (t) => {
  const dir = tempDir(t)
  writeFrame(dir, 'clion/idle-01.PNG', frame(8, 8, [10, 0, 0]))
  writeFrame(dir, 'clion/idle-02.png', frame(8, 8, [20, 0, 0]))

  const sheet = build(dir)

  assert.equal(sheet.data.animations.idle.frames, 2)
  assert.deepEqual(reds(sheet, 0, 2), [10, 20])
})

test('draws a placeholder for an animation without frames or idle art', (t) => {
  const dir = tempDir(t)
  writeFrame(dir, 'clion/attack-0.png', frame(8, 8))

  const sheet = build(dir)

  assert.equal(sheet.data.animations.attack.placeholder, false)
  assert.equal(sheet.data.animations.idle.placeholder, true)
  assert.equal(sheet.data.animations.idle.frames, 2)
  assert.deepEqual(pixelAt(cell(sheet, 0, 1), 4, 4), [...GREY, 255])
})

test('builds a sprite that has no folder out of placeholders', (t) => {
  const sheet = build(tempDir(t))

  assert.deepEqual(
    Object.values(sheet.data.animations).map((animation) => animation.placeholder),
    [true, true],
  )
})

test('ignores the files that systems leave behind', (t) => {
  const dir = tempDir(t)
  writeFile(dir, '.DS_Store', 'x')
  writeFile(dir, 'Thumbs.db', 'x')
  writeFile(dir, 'clion/.gitkeep', '')
  writeFile(dir, 'clion/.DS_Store', 'x')
  writeFile(dir, 'clion/Thumbs.db', 'x')

  assert.doesNotThrow(() => build(dir))
})

test('shrinks a large frame without letting transparent colors bleed in', () => {
  // Every 2x2 block is half opaque red and half transparent green.
  const source = solid(16, 16, [255, 0, 0, 255])
  for (let y = 0; y < 16; y++) {
    for (let x = 1; x < 16; x += 2) source.data.set([0, 255, 0, 0], (y * 16 + x) * 4)
  }

  const result = fitToFrame(source, 8, 8)

  assert.deepEqual(pixelAt(result, 0, 0), [255, 0, 0, 128])
  assert.deepEqual(pixelAt(result, 7, 7), [255, 0, 0, 128])
})

test('shrinks by a factor that is not whole', () => {
  const result = fitToFrame(solid(13, 13, [10, 20, 30, 255]), 8, 8)

  for (const [x, y] of [[0, 0], [3, 5], [7, 7]]) assert.deepEqual(pixelAt(result, x, y), [10, 20, 30, 255])
})

test('enlarges a small frame by a whole factor and stands it on the bottom, centered', () => {
  // 3x2 fits twice into 8x8, giving 6x4 with one column free on each side.
  const result = fitToFrame(solid(3, 2, [1, 2, 3, 255]), 8, 8)

  assert.deepEqual(pixelAt(result, 1, 4), [1, 2, 3, 255])
  assert.deepEqual(pixelAt(result, 6, 7), [1, 2, 3, 255])
  assert.equal(pixelAt(result, 0, 7)[3], 0)
  assert.equal(pixelAt(result, 7, 7)[3], 0)
  assert.equal(pixelAt(result, 4, 3)[3], 0)
})

test('keeps the shape of a tall frame', () => {
  const result = fitToFrame(solid(16, 32, [1, 2, 3, 255]), 8, 8)

  assert.equal(pixelAt(result, 1, 0)[3], 0)
  assert.equal(pixelAt(result, 2, 0)[3], 255)
  assert.equal(pixelAt(result, 5, 7)[3], 255)
  assert.equal(pixelAt(result, 6, 7)[3], 0)
})

const mistakes = [
  { title: 'a folder that is no sprite', files: { 'dragon/idle-0.png': frame(8, 8) }, message: /dragon: not a sprite folder/ },
  { title: 'a frame outside a sprite folder', files: { 'idle-0.png': frame(8, 8) }, message: /idle-0\.png: not a sprite folder/ },
  { title: 'a file name without a number', files: { 'clion/idle.png': frame(8, 8) }, message: /clion\/idle\.png: expected/ },
  { title: 'an underscore instead of a dash', files: { 'clion/idle_0.png': frame(8, 8) }, message: /clion\/idle_0\.png: expected/ },
  { title: 'a folder inside a sprite folder', files: { 'clion/old/idle-0.png': frame(8, 8) }, message: /clion\/old: expected/ },
  { title: 'an unknown animation', files: { 'clion/walk-0.png': frame(8, 8) }, message: /unknown animation "walk".*idle, attack/ },
  {
    title: 'a missing frame',
    files: { 'clion/idle-0.png': frame(8, 8), 'clion/idle-2.png': frame(8, 8) },
    message: /clion\/idle: frame 1 is missing/,
  },
  { title: 'numbering that starts late', files: { 'clion/idle-2.png': frame(8, 8) }, message: /must start at 0 or 1/ },
  {
    title: 'the same number twice',
    files: { 'clion/idle-1.png': frame(8, 8), 'clion/idle-01.png': frame(8, 8) },
    message: /both are frame 1/,
  },
  {
    title: 'too many frames',
    files: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`clion/idle-${i}.png`, frame(8, 8)])),
    message: /17 frames, at most 16/,
  },
  {
    title: 'frames of different sizes',
    files: { 'clion/idle-0.png': frame(8, 8), 'clion/attack-0.png': frame(9, 8) },
    message: /must be the same size/,
  },
  { title: 'a file that is no PNG', files: { 'clion/idle-0.png': 'JFIF not really' }, message: /clion\/idle-0\.png: not a readable PNG/ },
  { title: 'a frame with a background', files: { 'clion/idle-0.png': solid(8, 8, [255, 255, 255, 255]) }, message: /no transparent pixels/ },
  { title: 'an empty frame', files: { 'clion/idle-0.png': solid(8, 8, [0, 0, 0, 0]) }, message: /completely transparent/ },
]

for (const { title, files, message } of mistakes) {
  test(`refuses ${title}`, (t) => {
    const dir = tempDir(t)
    for (const [path, contents] of Object.entries(files)) {
      if (typeof contents === 'string') writeFile(dir, path, contents)
      else writeFrame(dir, path, contents)
    }

    assert.throws(() => build(dir), (error) => error instanceof FrameError && message.test(error.message))
  })
}

test('reports every problem at once', (t) => {
  const dir = tempDir(t)
  writeFrame(dir, 'clion/walk-0.png', frame(8, 8))
  writeFrame(dir, 'dragon/idle-0.png', frame(8, 8))

  assert.throws(() => build(dir), (error) => error.problems.length === 2)
})

test('writes only the sheets that changed', (t) => {
  const frames = tempDir(t)
  const out = join(tempDir(t), 'sprites')
  mkdirSync(join(frames, 'clion'))
  const sheets = () => buildSprites({ framesDir: frames, config, placeholder })

  assert.deepEqual(writeSprites(sheets(), out), ['clion'])
  const written = statSync(join(out, 'bosses/clion/sheet.png')).mtimeMs
  assert.deepEqual(writeSprites(sheets(), out), [])
  assert.equal(statSync(join(out, 'bosses/clion/sheet.png')).mtimeMs, written)

  writeFrame(frames, 'clion/idle-0.png', frame(8, 8))
  assert.deepEqual(writeSprites(sheets(), out), ['clion'])
})
