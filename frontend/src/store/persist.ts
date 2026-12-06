import type { FightHint, GameState, LastSpot, Persisted } from './state.ts'

/** The few `localStorage` calls the store needs. */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const TOKEN_KEY = 'bb.token'
const ACKED_KEY = 'bb.acked'
const FIGHT_KEY = 'bb.fight'
/** The id of the player who skipped the email prompt: another player is asked again. */
const EMAIL_SKIPPED_KEY = 'bb.emailSkipped'

/** Where the player last scanned, for the map. */
const SPOT_KEY = 'bb.spot'

/** A storage that forgets everything when the page closes, for tests and for browsers that refuse `localStorage`. */
export function createMemoryStorage(): KeyValueStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  }
}

/** `localStorage`, or a memory storage where the browser will not give it out. */
export function browserStorage(): KeyValueStorage {
  try {
    const probe = '__bb_probe'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    return createMemoryStorage()
  }
}

function parseHint(raw: string | null): FightHint | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { roundId, poiId, bossId } = value as Record<string, unknown>
    if (typeof roundId === 'string' && typeof poiId === 'string' && typeof bossId === 'string') {
      return { roundId, poiId, bossId }
    }
  } catch {
    // Someone edited it, or it is damaged; the server decides anyway.
  }
  return null
}

function parseSpot(raw: string | null): LastSpot | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { poiId, at } = value as Record<string, unknown>
    if (typeof poiId === 'string' && typeof at === 'number') return { poiId, at }
  } catch {
    // Damaged: the next scan writes it again.
  }
  return null
}

/**
 * Reads what the phone kept. None of it is trusted: the token is checked by the
 * server, and the hint only decides what is drawn until the first snapshot.
 */
export function loadPersisted(storage: KeyValueStorage): Persisted {
  try {
    return {
      token: storage.getItem(TOKEN_KEY) || null,
      ackedRoundId: storage.getItem(ACKED_KEY) || null,
      hint: parseHint(storage.getItem(FIGHT_KEY)),
      emailSkippedFor: storage.getItem(EMAIL_SKIPPED_KEY) || null,
      lastSpot: parseSpot(storage.getItem(SPOT_KEY)),
    }
  } catch {
    return { token: null, ackedRoundId: null, hint: null, emailSkippedFor: null, lastSpot: null }
  }
}

function write(storage: KeyValueStorage, key: string, value: string | null) {
  if (value === null) storage.removeItem(key)
  else storage.setItem(key, value)
}

/** Writes what changed between two states. */
export function savePersisted(storage: KeyValueStorage, before: GameState, after: GameState) {
  try {
    if (before.token !== after.token) write(storage, TOKEN_KEY, after.token)
    if (before.ackedRoundId !== after.ackedRoundId) write(storage, ACKED_KEY, after.ackedRoundId)
    if (before.emailSkippedFor !== after.emailSkippedFor) write(storage, EMAIL_SKIPPED_KEY, after.emailSkippedFor)
    if (before.lastSpot !== after.lastSpot) write(storage, SPOT_KEY, after.lastSpot ? JSON.stringify(after.lastSpot) : null)
    if (before.hint !== after.hint) write(storage, FIGHT_KEY, after.hint ? JSON.stringify(after.hint) : null)
  } catch {
    // A full or blocked storage only costs the reconnect help.
  }
}
