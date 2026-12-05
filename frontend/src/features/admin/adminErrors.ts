import { isApiError } from '../../api/index.ts'

const TEXTS: Record<string, string> = {
  wrong_password: 'Wrong password.',
  admin_disabled: 'The admin panel is off: the server has no ADMIN_PASSWORD.',
  too_many_requests: 'Too many tries. Wait a minute and try again.',
  invalid_state: 'The game is not in a state that allows this.',
  confirmation_required: 'Type WIPE to confirm.',
  invalid_poi: 'Check the POI: id, name, kind and a map position from 0 to 1.',
  unknown_boss: 'No question pool has that boss.',
  booth_exists: 'Another POI is already the booth.',
  poi_busy: 'A round is forming or running at this POI. Try again when it is over.',
  not_found: 'It no longer exists. Reload the list.',
  network: 'Could not reach the server. Check the connection.',
}

/**
 * What to tell booth staff about a failed admin request. For `invalid_config`
 * and `invalid_pool` the server's message names every problem, so it is shown as is.
 */
export function adminErrorText(error: unknown): string {
  if (!isApiError(error)) return TEXTS.network
  return TEXTS[error.code] ?? error.message
}

/** Whether the error means the admin has to log in again. */
export function needsLogin(error: unknown): boolean {
  return isApiError(error, 'unauthorized')
}
