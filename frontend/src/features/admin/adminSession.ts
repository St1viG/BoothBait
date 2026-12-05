// The admin token from POST /api/admin/login. It expires, so it is kept with its end.
import type { LoginResponse, UnixMs } from '../../types'

const KEY = 'bb.adminSession'

export interface AdminSession {
  token: string
  expiresAt: UnixMs
}

/** The saved session, or null if there is none or it has expired. */
export function loadAdminSession(now: UnixMs = Date.now()): AdminSession | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as AdminSession
    if (typeof session.token !== 'string' || typeof session.expiresAt !== 'number') return null
    return session.expiresAt > now ? session : null
  } catch {
    return null
  }
}

/**
 * Keeps the session for this browser tab only: an admin panel left open on a
 * shared booth laptop should not stay logged in for the next person.
 */
export function saveAdminSession(login: LoginResponse): AdminSession {
  const session = { token: login.token, expiresAt: login.expiresAt }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // Without storage the session lasts until the page reloads.
  }
  return session
}

export function clearAdminSession(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}
