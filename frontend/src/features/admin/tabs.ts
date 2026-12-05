/** The panels of the admin page, in the order of its tabs. */
export const ADMIN_TABS = [
  { id: 'game', label: 'Game' },
  { id: 'pois', label: 'POIs' },
  { id: 'settings', label: 'Settings' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'prizes', label: 'Prizes' },
  { id: 'stats', label: 'Live stats' },
  { id: 'pools', label: 'Question pools' },
] as const

export type AdminTab = (typeof ADMIN_TABS)[number]['id']

/** The tab named in the URL hash, so a reload stays on it; the game tab otherwise. */
export function tabFromHash(hash: string): AdminTab {
  const id = hash.replace(/^#/, '')
  return ADMIN_TABS.find((t) => t.id === id)?.id ?? 'game'
}
