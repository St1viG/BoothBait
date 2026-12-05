// Packs the frames in `frames/` into the sheets the frontend ships.
// Run with `npm run build`. Pass `--frames <dir>` or `--out <dir>` to try art
// somewhere else without touching the committed sheets.

import { parseArgs } from 'node:util'
import { buildSprites, FrameError, writeSprites } from './lib/pack.mjs'
import { FRAMES_DIR, SPRITES_DIR } from './lib/paths.mjs'
import { drawPlaceholder } from './lib/placeholder.mjs'
import config from './sprites.config.mjs'

const { values } = parseArgs({
  options: {
    frames: { type: 'string', default: FRAMES_DIR },
    out: { type: 'string', default: SPRITES_DIR },
  },
})

try {
  const sheets = buildSprites({ framesDir: values.frames, config, placeholder: drawPlaceholder })
  const written = new Set(writeSprites(sheets, values.out))
  for (const { sprite, data } of sheets) {
    const animations = Object.entries(data.animations)
    const missing = animations.filter(([, animation]) => animation.placeholder).map(([name]) => name)
    let art = 'real art'
    if (missing.length === animations.length) art = 'placeholder'
    else if (missing.length > 0) art = `placeholder for ${missing.join(', ')}`
    console.log(`${written.has(sprite.name) ? 'wrote    ' : 'unchanged'}  ${sprite.output}  (${art})`)
  }
} catch (error) {
  if (!(error instanceof FrameError)) throw error
  console.error(error.message)
  process.exitCode = 1
}
