/**
 * Loaders of the screens that are not part of the first download. The first screens
 * (welcome, registration, scan results, join countdown) ship with the app; a fight, its
 * result, the profile and the scanner come in their own files. One function per file: `React.lazy`
 * and the warm-ups call the same one, so the browser fetches each file once.
 *
 * Nothing outside these functions may import `features/battle`, `features/result` or
 * `features/profile` directly, or the screen goes back into the first download.
 */
export const loadBattleChunk = () => import('../features/battle/index.ts')
export const loadResultChunk = () => import('../features/result/index.ts')
export const loadProfileChunk = () => import('../features/profile/index.ts')
export const loadCampChunk = () => import('../features/camp/index.ts')
export const loadScannerChunk = () => import('../features/scanner/index.ts')

/** Starts a download nobody waits for. A failure is ignored: the screen asks again when it is needed. */
export function warm(load: () => Promise<unknown>): void {
  load().catch(() => {})
}
