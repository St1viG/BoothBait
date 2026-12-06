// The POI form keeps what is typed as text, and turns it into a POIRequest on save.
import type { AdminPOI, POIKind, POIRequest } from '../../types'

export interface PoiDraft {
  isNew: boolean
  id: string
  name: string
  hint: string
  kind: POIKind
  /** Empty for no boss. */
  bossId: string
  capturable: boolean
  mapX: string
  mapY: string
}

/** The longest hint the server takes, in characters. */
export const MAX_HINT = 120

const POI_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function emptyPoiDraft(): PoiDraft {
  return { isNew: true, id: '', name: '', hint: '', kind: 'spot', bossId: '', capturable: true, mapX: '0.5', mapY: '0.5' }
}

export function poiToDraft(poi: AdminPOI): PoiDraft {
  return {
    isNew: false,
    id: poi.id,
    name: poi.name,
    hint: poi.hint,
    kind: poi.kind,
    bossId: poi.bossId ?? '',
    capturable: poi.capturable,
    mapX: String(poi.mapX),
    mapY: String(poi.mapY),
  }
}

function position(value: string): number | null {
  if (value.trim() === '') return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 && n <= 1 ? n : null
}

/** What is wrong with the draft, in the order of the form. */
export function poiDraftProblems(draft: PoiDraft): string[] {
  const problems: string[] = []
  if (!POI_ID.test(draft.id)) problems.push('Id: lower case letters, digits and single hyphens')
  if (draft.name.trim() === '') problems.push('Name: required')
  if ([...draft.hint.trim()].length > MAX_HINT) problems.push(`Hint: at most ${MAX_HINT} characters`)
  if (position(draft.mapX) === null) problems.push('Map position across: a number from 0 to 1')
  if (position(draft.mapY) === null) problems.push('Map position down: a number from 0 to 1')
  return problems
}

export function draftToRequest(draft: PoiDraft): POIRequest {
  return {
    name: draft.name.trim(),
    hint: draft.hint.trim(),
    kind: draft.kind,
    bossId: draft.bossId === '' ? null : draft.bossId,
    capturable: draft.capturable,
    mapX: position(draft.mapX) ?? 0,
    mapY: position(draft.mapY) ?? 0,
  }
}
