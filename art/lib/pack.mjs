// Turns single frame PNGs into one sprite sheet per sprite, plus its frame data.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createImage, decodePng, encodePng, fitToFrame, isFullyOpaque, isFullyTransparent, paste } from './image.mjs'

const FRAME_FILE = /^([a-z]+)-(\d+)\.[pP][nN][gG]$/

export const SHEET_IMAGE = 'sheet.png'
export const SHEET_DATA = 'sheet.json'

export class FrameError extends Error {
  constructor(problems) {
    super(['Cannot pack the sprites:', ...problems.map((problem) => `  - ${problem}`)].join('\n'))
    this.name = 'FrameError'
    this.problems = problems
  }
}

/** Directory entries in a stable order, without the files that systems leave behind. */
export function listEntries(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'Thumbs.db')
    .sort((a, b) => (a.name < b.name ? -1 : 1))
}

/** How many idle frames stand in for an animation that has no art yet. */
const STAND_IN_FRAMES = 4

/** A sprite's animations: those of its kind, with what the sprite changes or adds. */
export function animationsOf(sprite, kind) {
  const animations = { ...kind.animations }
  for (const [name, settings] of Object.entries(sprite.animations ?? {})) {
    animations[name] = { ...animations[name], ...settings }
  }
  return animations
}

/**
 * Builds every sheet in memory. An animation without frames borrows the first
 * idle frames of its sprite, so a character never turns into its stand-in in
 * the middle of a fight. Without idle art it gets the frames that
 * `placeholder(sprite, animation)` draws. Throws a FrameError that lists every
 * problem, so nothing gets written unless all frames are good.
 */
export function buildSprites({ framesDir, config, placeholder }) {
  const problems = []
  const found = readFrames(framesDir, config, problems)
  if (problems.length > 0) throw new FrameError(problems)
  return config.sprites.map((sprite) =>
    buildSheet(sprite, config.kinds[sprite.kind], found.get(sprite.name) ?? new Map(), placeholder),
  )
}

/** Writes the sheets that changed and returns the names of those sprites. */
export function writeSprites(sheets, outDir) {
  const written = []
  for (const { sprite, image, data } of sheets) {
    const dir = join(outDir, sprite.output)
    const imagePath = join(dir, SHEET_IMAGE)
    const dataPath = join(dir, SHEET_DATA)
    const json = `${JSON.stringify(data, null, 2)}\n`
    // Pixels are compared, not bytes: another zlib version may compress the
    // same sheet differently, and that should not show up as a change.
    const sameImage = hasPixels(imagePath, image)
    const sameData = readIfPresent(dataPath)?.toString() === json
    if (sameImage && sameData) continue
    mkdirSync(dir, { recursive: true })
    if (!sameImage) writeFileSync(imagePath, encodePng(image))
    if (!sameData) writeFileSync(dataPath, json)
    written.push(sprite.name)
  }
  return written
}

function hasPixels(path, image) {
  const bytes = readIfPresent(path)
  if (!bytes) return false
  const current = decodePng(bytes)
  return current.width === image.width && current.height === image.height && current.data.equals(image.data)
}

function readIfPresent(path) {
  try {
    return readFileSync(path)
  } catch (error) {
    if (error.code === 'ENOENT') return undefined
    throw error
  }
}

function readFrames(framesDir, config, problems) {
  const sprites = new Map(config.sprites.map((sprite) => [sprite.name, sprite]))
  const found = new Map()
  for (const entry of listEntries(framesDir)) {
    const sprite = sprites.get(entry.name)
    if (!sprite || !entry.isDirectory()) {
      problems.push(`${entry.name}: not a sprite folder. Frames go in one of: ${[...sprites.keys()].join(', ')}`)
      continue
    }
    found.set(sprite.name, readSpriteFrames(join(framesDir, sprite.name), sprite, config, problems))
  }
  return found
}

/** Reads one sprite folder into a map from animation name to fitted frames. */
function readSpriteFrames(dir, sprite, config, problems) {
  const kind = config.kinds[sprite.kind]
  const animations = animationsOf(sprite, kind)
  const { frameSize } = kind
  const files = new Map()
  for (const entry of listEntries(dir)) {
    const file = `${sprite.name}/${entry.name}`
    const match = entry.isDirectory() ? null : FRAME_FILE.exec(entry.name)
    if (!match) {
      problems.push(`${file}: expected a file named <animation>-<number>.png`)
      continue
    }
    const [, animation, number] = match
    if (!Object.hasOwn(animations, animation)) {
      problems.push(`${file}: unknown animation "${animation}". ${sprite.name} has: ${Object.keys(animations).join(', ')}`)
      continue
    }
    if (!files.has(animation)) files.set(animation, [])
    files.get(animation).push({ number: Number(number), file, path: join(dir, entry.name) })
  }

  const result = new Map()
  let first
  for (const [animation, frames] of files) {
    frames.sort((a, b) => a.number - b.number)
    checkNumbering(`${sprite.name}/${animation}`, frames, config.maxFrames, problems)
    const fitted = []
    for (const { file, path } of frames) {
      const image = readFrame(file, path, problems)
      if (!image) continue
      first ??= { file, width: image.width, height: image.height }
      if (image.width !== first.width || image.height !== first.height) {
        problems.push(
          `${file}: ${image.width}x${image.height}, but ${first.file} is ${first.width}x${first.height}. ` +
            'All frames of a sprite must be the same size',
        )
        continue
      }
      // Only the fitted frame is kept, so large source art does not pile up in memory.
      fitted.push(fitToFrame(image, frameSize, frameSize))
    }
    result.set(animation, fitted)
  }
  return result
}

function checkNumbering(name, frames, maxFrames, problems) {
  if (frames.length > maxFrames) {
    problems.push(`${name}: ${frames.length} frames, at most ${maxFrames} are allowed`)
  }
  if (frames[0].number > 1) {
    problems.push(`${frames[0].file}: numbering must start at 0 or 1`)
  }
  for (let i = 1; i < frames.length; i++) {
    const previous = frames[i - 1]
    if (frames[i].number === previous.number) {
      problems.push(`${previous.file} and ${frames[i].file}: both are frame ${previous.number}`)
    } else if (frames[i].number !== previous.number + 1) {
      problems.push(`${name}: frame ${previous.number + 1} is missing`)
    }
  }
}

function readFrame(file, path, problems) {
  let image
  try {
    image = decodePng(readFileSync(path))
  } catch (error) {
    problems.push(`${file}: not a readable PNG (${error.message.trim()}). A renamed JPEG or WebP has to be converted`)
    return undefined
  }
  if (isFullyTransparent(image)) {
    problems.push(`${file}: the frame is completely transparent`)
  } else if (isFullyOpaque(image)) {
    problems.push(`${file}: no transparent pixels. Remove the background first`)
  }
  return image
}

function buildSheet(sprite, kind, found, placeholder) {
  const { frameSize } = kind
  const rows = Object.entries(animationsOf(sprite, kind)).map(([name, settings]) => {
    const real = found.get(name)
    const frames =
      real ??
      found.get('idle')?.slice(0, STAND_IN_FRAMES) ??
      placeholder(sprite, name).map((image) => fitToFrame(image, frameSize, frameSize))
    return { name, settings, frames, isPlaceholder: !real }
  })

  const columns = Math.max(...rows.map((row) => row.frames.length))
  const image = createImage(columns * frameSize, rows.length * frameSize)
  const animations = {}
  rows.forEach(({ name, settings, frames, isPlaceholder }, row) => {
    frames.forEach((frame, column) => paste(image, frame, column * frameSize, row * frameSize))
    animations[name] = { row, frames: frames.length, fps: settings.fps, loop: settings.loop, placeholder: isPlaceholder }
  })

  const data = { image: SHEET_IMAGE, frameWidth: frameSize, frameHeight: frameSize, columns, rows: rows.length, animations }
  return { sprite, image, data }
}
