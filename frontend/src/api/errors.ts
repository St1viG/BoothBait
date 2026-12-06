import type { APIError, ErrorCode } from '../types/index.ts'

/** What an `ApiError` can name: a code of the contract, or `network` when no answer came. */
export type ClientErrorCode = ErrorCode | 'network'

/** A failed request. `code` is the server's `ErrorCode`, or `network` if the server never answered. */
export class ApiError extends Error {
  readonly code: ClientErrorCode
  readonly status: number

  constructor(code: ClientErrorCode, message: string, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }

  /** True when trying the same request again later can work. */
  get retryable(): boolean {
    return this.code === 'network' || this.code === 'internal' || this.code === 'too_many_requests'
  }
}

export function isApiError(error: unknown, code?: ClientErrorCode): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code)
}

const codeByStatus: Record<number, ClientErrorCode> = {
  400: 'bad_request',
  401: 'unauthorized',
  404: 'not_found',
  429: 'too_many_requests',
  // The dev proxy answers like this when the Go server is not running.
  502: 'network',
  503: 'network',
  504: 'network',
}

function looksLikeApiError(body: unknown): body is APIError {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as APIError).code === 'string' &&
    typeof (body as APIError).message === 'string'
  )
}

/** Turns a failed HTTP answer into an `ApiError`, with or without an `APIError` body. */
export function errorFromResponse(status: number, body: unknown): ApiError {
  if (looksLikeApiError(body)) return new ApiError(body.code, body.message, status)
  return new ApiError(codeByStatus[status] ?? 'internal', `The server answered ${status}`, status)
}

/** Short texts for the codes a player can meet, for screens that show an error as it is. */
const messages: Partial<Record<ClientErrorCode, string>> = {
  network: 'Cannot reach the game. Check your connection and try again.',
  internal: 'The game server had a problem. Try again in a moment.',
  too_many_requests: 'Too many tries. Wait a moment and try again.',
  unauthorized: 'Your session is no longer valid. Scan the registration code to register again.',
  invalid_username: 'Pick a name of 1 to 20 characters.',
  username_taken: 'That name is taken. Pick another one.',
  invalid_code: 'This QR code does not belong to the game.',
  code_expired: 'The QR code changed while you were typing. Scan it again.',
  not_booth_code: 'Registration only works at our booth. Scan the booth code.',
  invalid_email: 'That does not look like an email address.',
  consent_required: 'Tick the box to let us store your email.',
  round_not_found: 'That fight is over.',
  not_in_round: 'You are no longer in this fight.',
  question_closed: 'Too late: that question is closed.',
  invalid_state: 'The game does not allow that right now.',
}

/** What to tell the player about an error. Falls back to the server's own message. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) return messages[error.code] ?? error.message
  return 'Something went wrong. Try again.'
}
