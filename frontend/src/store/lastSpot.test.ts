import { describe, expect, it } from 'vitest'
import { poi, scanResult } from './fixtures.ts'
import { createMemoryStorage, loadPersisted, savePersisted } from './persist.ts'
import { initialState, reduce } from './state.ts'

const visitor = initialState({ token: null, ackedRoundId: null, hint: null })
const scanned = reduce(visitor, { type: 'scanned', code: 'abc', result: scanResult({ outcome: 'go_to_booth', round: null }), receivedAt: 5_000 })

describe('where the player last scanned', () => {
  it('is unknown before the first scan', () => {
    expect(visitor.lastSpot).toBeNull()
  })

  it('is the spot of any scan the server answered, even a refused one', () => {
    expect(scanned.lastSpot).toEqual({ poiId: poi.id, at: 5_000 })
    expect(reduce(scanned, { type: 'dismissScan' }).lastSpot).toEqual(scanned.lastSpot)
  })

  it('survives a sign-out, because the phone has not moved', () => {
    expect(reduce(scanned, { type: 'signedOut' }).lastSpot).toEqual(scanned.lastSpot)
  })

  it('is kept across a reload', () => {
    const storage = createMemoryStorage()
    savePersisted(storage, visitor, scanned)
    expect(loadPersisted(storage).lastSpot).toEqual(scanned.lastSpot)
  })

  it('ignores what was damaged in storage', () => {
    const storage = createMemoryStorage()
    for (const raw of ['not json', '7', '{"poiId":3,"at":1}']) {
      storage.setItem('bb.spot', raw)
      expect(loadPersisted(storage).lastSpot).toBeNull()
    }
  })
})
