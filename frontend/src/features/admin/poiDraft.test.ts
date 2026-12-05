import { describe, expect, it } from 'vitest'
import { draftToRequest, emptyPoiDraft, poiDraftProblems, poiToDraft } from './poiDraft.ts'

describe('POI drafts', () => {
  it('start empty and list what is missing', () => {
    expect(poiDraftProblems(emptyPoiDraft())).toEqual([
      'Id: lower case letters, digits and single hyphens',
      'Name: required',
    ])
  })

  it('check map positions', () => {
    const draft = { ...emptyPoiDraft(), id: 'a', name: 'A', mapX: '1.5', mapY: '' }
    expect(poiDraftProblems(draft)).toEqual([
      'Map position across: a number from 0 to 1',
      'Map position down: a number from 0 to 1',
    ])
  })

  it('round-trip a POI into a request', () => {
    const poi = {
      id: 'stage',
      name: 'Main stage',
      kind: 'spot' as const,
      bossId: null,
      capturable: false,
      mapX: 0.25,
      mapY: 0.75,
      tabletPaired: true,
      boothUrl: null,
    }
    const draft = { ...poiToDraft(poi), name: '  Main stage  ' }
    expect(poiDraftProblems(draft)).toEqual([])
    expect(draftToRequest(draft)).toEqual({ name: 'Main stage', kind: 'spot', bossId: null, capturable: false, mapX: 0.25, mapY: 0.75 })
    expect(draftToRequest({ ...draft, bossId: 'clion' }).bossId).toBe('clion')
  })
})
