/** What the Dungeons list shows, worked out from the venue's spots and the player. */
import { bossName } from '../../lib/bosses.ts'
import type { POI, Profile } from '../../types/index.ts'
import { isSealed } from '../hub/hubView.ts'

/** How a row of the list looks: the player's own flag, a boss they have faced, or one still sealed. */
export type RowKind = 'mine' | 'open' | 'sealed'

export function rowKind(poi: POI, profile: Profile | null): RowKind {
  if (profile && poi.holder?.playerId === profile.id) return 'mine'
  return isSealed(poi, profile) ? 'sealed' : 'open'
}

const ORDER: Record<RowKind, number> = { mine: 0, open: 1, sealed: 2 }

/** The player's flags first, then the bosses they have faced, then the sealed ones; otherwise in the venue's order. */
export function sortRows(pois: POI[], profile: Profile | null): POI[] {
  return pois
    .map((poi, index) => ({ poi, index, kind: rowKind(poi, profile) }))
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.index - b.index)
    .map(({ poi }) => poi)
}

/** Who has the flag, in a few words. */
function holderWords(poi: POI, playerId: string | undefined): string {
  if (!poi.capturable) return 'no flag here'
  if (!poi.holder) return 'unclaimed'
  return poi.holder.playerId === playerId ? 'you hold the flag' : `held by ${poi.holder.username}`
}

/** The line under a dungeon's name: its product once faced, who has the flag, and whether a fight is on. */
export function rowLine(poi: POI, profile: Profile | null): string {
  const parts: string[] = []
  if (poi.boss && !isSealed(poi, profile)) parts.push(bossName(poi.boss.id))
  if (!poi.boss) parts.push('no boss yet')
  parts.push(holderWords(poi, profile?.id))
  if (poi.roundStatus === 'forming') parts.push('a fight is about to start')
  else if (poi.roundStatus === 'running') parts.push('fight in progress')
  return parts.join(' · ')
}
