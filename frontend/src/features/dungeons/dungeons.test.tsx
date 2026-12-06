import { describe, expect, it } from 'vitest'
import { poi, profile } from '../../store/fixtures.ts'
import { initialState } from '../../store/index.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import type { POI } from '../../types/index.ts'
import { spotOfPath } from '../menu/spots.ts'
import { rowKind, rowLine, sortRows } from './dungeonsView.ts'
import { DungeonsScreen } from './index.ts'

const spot = (id: string, bossId: string | null, extra: Partial<POI> = {}): POI => ({
  ...poi,
  id,
  name: id,
  boss: bossId ? { id: bossId, name: bossId } : null,
  ...extra,
})
const holder = (playerId: string, username: string) => ({ playerId, username, timeMs: 1, capturedAt: 0, passivePointsPerMinute: 10 })
const me = { ...profile, id: 'p1', stats: { ...profile.stats, bossesFought: ['clion', 'webstorm'] } }

describe('the rows of the dungeons', () => {
  const mine = spot('booth', 'clion', { holder: holder('p1', 'ana') })
  const taken = spot('cafe', 'webstorm', { holder: holder('p2', 'bo') })
  const sealed = spot('hall', 'pycharm', { holder: holder('p3', 'cy') })

  it('put the player\'s flags first, the bosses they have faced next and the sealed ones last', () => {
    expect(sortRows([sealed, taken, mine], me).map((row) => row.id)).toEqual(['booth', 'cafe', 'hall'])
    expect([mine, taken, sealed].map((row) => rowKind(row, me))).toEqual(['mine', 'open', 'sealed'])
  })

  it('name the product of a faced boss only, with who holds the flag', () => {
    expect(rowLine(mine, me)).toBe('CLion · you hold the flag')
    expect(rowLine(taken, me)).toBe('WebStorm · held by bo')
    expect(rowLine(sealed, me)).toBe('held by cy')
    expect(rowLine(spot('lab', 'pycharm', { roundStatus: 'running' }), me)).toBe('unclaimed · fight in progress')
  })

  it('are all sealed for a visitor', () => {
    expect(rowKind(taken, null)).toBe('sealed')
  })
})

describe('the dungeons page', () => {
  it('waits for the venue, with the way to the scanner and back to the hub', () => {
    const html = renderWithState(<DungeonsScreen />, readyState())
    expect(html).toContain('Dungeons')
    expect(html).toContain('Loading the dungeons')
    expect(html).toContain('href="/scanner"')
    expect(html).toContain('aria-label="Hub"')
  })

  it('invites a visitor in', () => {
    expect(renderWithState(<DungeonsScreen />, initialState({ token: null, ackedRoundId: null, hint: null }))).toContain('New here?')
  })
})

describe('a link to the map', () => {
  it('names the spot to point at', () => {
    expect(spotOfPath('/map?spot=web-cafe')).toBe('web-cafe')
    expect(spotOfPath('/map')).toBeNull()
    expect(spotOfPath('/map?calibrate')).toBeNull()
  })
})
