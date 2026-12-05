import type { IconName } from '../../components/ui/index.ts'
import type { POI } from '../../types'

/** The icon on a POI's pin: the booth, a fight, a forming round or its flag. */
export function pinIcon(poi: POI): IconName {
  if (poi.kind === 'booth') return 'star'
  if (poi.roundStatus === 'running') return 'sword'
  if (poi.roundStatus === 'forming') return 'hourglass'
  return 'flag'
}

/** What a POI's pin means, for screen readers. */
export function pinLabel(poi: POI): string {
  if (poi.kind === 'booth') return 'Our booth'
  if (poi.roundStatus === 'running') return 'Fight in progress'
  if (poi.roundStatus === 'forming') return 'Round forming'
  return poi.holder ? `Flag held by ${poi.holder.username}` : 'Flag is free'
}
