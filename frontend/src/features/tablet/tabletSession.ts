// The tablet's token, kept apart from a player's, and texts for pairing errors.
// Requests and the WebSocket go through FE1's client in src/api.
import { isApiError } from '../../api/index.ts'

const TOKEN_KEY = 'bb.tabletToken'

export function loadTabletToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function saveTabletToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // Private mode can refuse storage; the tablet then pairs again after a reload.
  }
}

export function clearTabletToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Nothing to clear.
  }
}

/** What to tell booth staff when pairing fails. */
export function pairingErrorText(error: unknown): string {
  if (isApiError(error, 'invalid_pairing_code')) return 'That code is unknown, used or expired. Make a new one.'
  if (isApiError(error, 'too_many_requests')) return 'Too many tries. Wait a minute and try again.'
  if (isApiError(error, 'network') || !isApiError(error)) {
    return 'Could not reach the server. Check the connection and try again.'
  }
  return error.message
}
