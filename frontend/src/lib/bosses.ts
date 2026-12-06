const BOSS_NAMES: Record<string, string> = {
  clion: 'CLion',
  rustrover: 'RustRover',
  pycharm: 'PyCharm',
  'intellij-idea': 'IntelliJ IDEA',
  intellij: 'IntelliJ IDEA',
  webstorm: 'WebStorm',
}

/** The product name of a boss id. An id with no known name is shown as it is, capitalised. */
export function bossName(bossId: string): string {
  return BOSS_NAMES[bossId] ?? bossId.charAt(0).toUpperCase() + bossId.slice(1)
}

/**
 * A boss's icon: its head alone, 128 x 128. `dark` is its silhouette, black with a violet edge, for a
 * boss the player has not met. A boss with no art yet (RustRover) has neither file.
 */
export function bossIconUrl(bossId: string, dark = false): string {
  return `/assets/sprites/bosses/${bossId}/${dark ? 'icon-dark' : 'icon'}.png`
}

/** Bosses that have a character name. The others go by their product until their art exists. */
const BOSS_TITLES: Record<string, string> = {
  'intellij-idea': 'Twin Dragons',
  webstorm: 'Storm Wizard',
}

/** What the fight screen calls the boss. */
export function bossTitle(bossId: string): string {
  return BOSS_TITLES[bossId] ?? bossName(bossId)
}

/**
 * The reaction a boss plays for one hit: any of its sheet's animations named `hurt...`. The pick
 * comes from a hash of the hit's key, not from dice, so it stays the same however often a screen
 * redraws.
 */
export function bossHurt(animations: object | undefined, hitKey: string): string {
  const reactions = Object.keys(animations ?? {}).filter((name) => name.startsWith('hurt'))
  if (reactions.length < 2) return 'hurt'
  return reactions[pickIndex(hitKey, reactions.length)]!
}

/** A number from 0 to `count - 1` that depends only on `key`, spread evenly over many keys. */
export function pickIndex(key: string, count: number): number {
  let hash = 0x811c9dc5
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193)
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
  return ((hash ^ (hash >>> 16)) >>> 0) % count
}

/** Bosses whose hit art starts with a flash of its own, so a screen must not add one. */
const OWN_HIT_FLASH = new Set(['clion', 'pycharm', 'webstorm'])

export function bossFlashesItself(bossId: string): boolean {
  return OWN_HIT_FLASH.has(bossId)
}
