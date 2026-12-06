import type { POI } from '../../types/index.ts'

/** What a player reads under a spot's name: its boss, and who has the flag or whether a fight is on. */
export function spotStatus(poi: POI, playerId: string | undefined): string {
  const parts = [poi.boss?.name ?? 'No boss']
  if (poi.kind === 'booth') parts.push('our booth')
  if (poi.roundStatus === 'forming') parts.push('a fight is about to start')
  else if (poi.roundStatus === 'running') parts.push('fight in progress')
  else if (poi.capturable) {
    if (!poi.holder) parts.push('flag is free')
    else parts.push(poi.holder.playerId === playerId ? 'your flag' : `${poi.holder.username}'s flag`)
  }
  return parts.join(' · ')
}

/** The time of day of a scan, such as 14:05. */
export function clockTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/** The spot a link to the map asks for, such as `/map?spot=cafe`, or null. */
export function spotOfPath(path: string): string | null {
  return new URL(path, 'http://app.local').searchParams.get('spot') || null
}
