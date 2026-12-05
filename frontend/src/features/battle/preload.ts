import { loadParticleAssets } from '../../components/particles/loadParticleAssets.ts'
import { loadBattleChunk, loadProfileChunk, loadResultChunk, warm } from '../../lib/screenChunks.ts'
import { bossSheetUrl, loadSheet, playerSheetUrl, sheetImageUrl } from './sprites.ts'

const started = new Set<string>()

/** Runs `start` the first time `key` is seen. */
function once(key: string, start: () => void) {
  if (started.has(key)) return
  started.add(key)
  start()
}

/** Downloads a sprite sheet's frame data, then its picture, so the first frame of the fight is drawn at once. */
function warmSheet(url: string) {
  once(url, () => {
    loadSheet(url)
      .then((sheet) => {
        const image = new Image()
        image.src = sheetImageUrl(sheet, url)
        return image.decode().catch(() => {})
      })
      // Asked again by the sprite itself if this failed.
      .catch(() => started.delete(url))
  })
}

/**
 * Everything the fight needs, started while the player is still on the registration form or in
 * the join countdown: the screen's code, the boss and the player's sprite sheets and the particle
 * textures. Import this file, not `index.ts`, so the screen itself stays out of the first download.
 */
export function warmBattle(bossId: string, playerColour: string) {
  once('battle-chunk', () => warm(loadBattleChunk))
  warmSheet(bossSheetUrl(bossId))
  warmSheet(playerSheetUrl(playerColour))
  once('particles', () => {
    loadParticleAssets().catch(() => started.delete('particles'))
  })
}

/** The screens a fight leads to, fetched once the fight is on, so the result is not behind a download. */
export function warmAfterBattle() {
  once('result-chunk', () => warm(loadResultChunk))
  once('profile-chunk', () => warm(loadProfileChunk))
}
