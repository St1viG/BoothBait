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

/** The five colours of the player sprites, in the order the round's fighters take them. */
export const PLAYER_COLORS = ['red', 'blue', 'green', 'yellow', 'purple'] as const

export function playerColor(index: number): (typeof PLAYER_COLORS)[number] {
  return PLAYER_COLORS[((index % PLAYER_COLORS.length) + PLAYER_COLORS.length) % PLAYER_COLORS.length]
}
