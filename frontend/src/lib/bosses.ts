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

/** Bosses that have a character name. The others go by their product until their art exists. */
const BOSS_TITLES: Record<string, string> = {
  'intellij-idea': 'Twin Dragons',
  webstorm: 'Storm Wizard',
}

/** What the fight screen calls the boss. */
export function bossTitle(bossId: string): string {
  return BOSS_TITLES[bossId] ?? bossName(bossId)
}
