// Packs the frames in `frames/` into the sheets the frontend ships.
// Run with `npm run build`. Pass `--frames <dir>` or `--out <dir>` to try art
// somewhere else without touching the committed sheets.

import { parseArgs } from 'node:util'
import { buildIcons, writeIcons } from './lib/icons.mjs'
import { buildSprites, FrameError, writeSprites } from './lib/pack.mjs'
import { FRAMES_DIR, SPRITES_DIR } from './lib/paths.mjs'
import { drawPlaceholder } from './lib/placeholder.mjs'
import { ICON_MARGIN, ICON_SIZE, ICONS, SCRAP, SILHOUETTE_EDGE } from './icons.config.mjs'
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

  const icons = buildIcons({ framesDir: values.frames, icons: ICONS, size: ICON_SIZE, margin: ICON_MARGIN, scrap: SCRAP, edge: SILHOUETTE_EDGE })
  const iconsWritten = new Set(writeIcons(icons, values.out, config.sprites))
  for (const { id } of icons) console.log(`${iconsWritten.has(id) ? 'wrote    ' : 'unchanged'}  bosses/${id}/icon  (head and silhouette)`)
} catch (error) {
  if (!(error instanceof FrameError)) throw error
  console.error(error.message)
  process.exitCode = 1
}
