import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { POI } from '../../types'
import { pinIcon, pinLabel } from './pins.ts'
import { VenueMap } from './VenueMap.tsx'

const poi: POI = {
  id: 'idea-lab',
  name: 'IDEA lab',
  hint: '',
  kind: 'spot',
  boss: { id: 'intellij-idea', name: 'IntelliJ IDEA' },
  capturable: true,
  holder: null,
  capturePoints: 100,
  roundStatus: 'idle',
  mapX: 0.25,
  mapY: 1.5,
}

const holder = { playerId: 'p', username: 'ana', timeMs: 1, capturedAt: 0, passivePointsPerMinute: 10 }

describe('VenueMap', () => {
  it('places POIs by their map position, kept inside the map', () => {
    const html = renderToStaticMarkup(<VenueMap pois={[poi]} />)
    expect(html).toContain('left:25%')
    expect(html).toContain('top:100%')
    expect(html).toContain('IntelliJ IDEA')
  })

  it('names the flag holder', () => {
    const html = renderToStaticMarkup(<VenueMap pois={[{ ...poi, holder }]} />)
    expect(html).toContain('data-held="true"')
    expect(html).toContain('ana')
  })

  it('picks a pin for the booth, a fight, a forming round and a flag', () => {
    expect(pinIcon({ ...poi, kind: 'booth' })).toBe('star')
    expect(pinIcon({ ...poi, roundStatus: 'running' })).toBe('sword')
    expect(pinIcon({ ...poi, roundStatus: 'forming' })).toBe('hourglass')
    expect(pinIcon(poi)).toBe('flag')
    expect(pinLabel(poi)).toBe('Flag is free')
    expect(pinLabel({ ...poi, holder })).toBe('Flag held by ana')
  })
})
