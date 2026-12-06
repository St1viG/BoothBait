import { loadParticleAssets } from '../../components/particles/loadParticleAssets.ts'
import { loadBattleChunk, loadProfileChunk, loadResultChunk, warm } from '../../lib/screenChunks.ts'
import { BACKDROP_URL, bossSheetUrl, loadSheet, sheetImageUrl, VICTORY_BACKDROP_URL } from './sprites.ts'

const started = new Set<string>()

/** Runs `start` the first time `key` is seen. */
function once(key: string, start: () => void) {
  if (started.has(key)) return
  started.add(key)
  start()
}

function loadImage(url: string) {
  const image = new Image()
  image.src = url
  return image.decode().catch(() => {})
}

/** Downloads a sprite sheet's frame data, then its picture, so the first frame of the fight is drawn at once. */
function warmSheet(url: string) {
  once(url, () => {
    loadSheet(url)
      .then((sheet) => loadImage(sheetImageUrl(sheet, url)))
      // Asked again by the sprite itself if this failed.
      .catch(() => started.delete(url))
  })
}

/**
 * Everything the fight needs, started while the player is still on the registration form or in
 * the join countdown: the screen's code, the dungeon backdrop, the boss's sprite sheet and the
 * particle textures. Import this file, not `index.ts`, so the screen itself stays out of the first download.
 */
export function warmBattle(bossId: string) {
  once('battle-chunk', () => warm(loadBattleChunk))
  warmSheet(bossSheetUrl(bossId))
  once(BACKDROP_URL, () => void loadImage(BACKDROP_URL))
  once('particles', () => {
    loadParticleAssets().catch(() => started.delete('particles'))
  })
}

/** The screens a fight leads to, fetched once the fight is on, so the result is not behind a download. */
export function warmAfterBattle() {
  once('result-chunk', () => warm(loadResultChunk))
  once('profile-chunk', () => warm(loadProfileChunk))
  once(VICTORY_BACKDROP_URL, () => void loadImage(VICTORY_BACKDROP_URL))
}
