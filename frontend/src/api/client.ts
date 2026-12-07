import { apiBase } from './endpoint.ts'
import { ApiError, errorFromResponse } from './errors.ts'
import type { ApiClient } from './types.ts'

export interface ApiClientOptions {
  /** Prefix of every path. Defaults to `apiBase()`: empty, the page's own origin, unless `VITE_API_URL` is set. */
  baseUrl?: string
  /** The token of whoever is using the client: a player, a tablet or an admin. */
  getToken?: () => string | null
  /** For tests. */
  fetch?: typeof fetch
  /** A request that takes longer is a network error. */
  timeoutMs?: number
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

interface RequestOptions {
  body?: unknown
  /** False for the endpoints that take no token, so a stale one cannot get in their way. */
  auth?: boolean
}

const DEFAULT_TIMEOUT_MS = 10_000

/** Talks to the Go server over the REST endpoints in `docs/API.md`. */
export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const { baseUrl = apiBase(), getToken = () => null, timeoutMs = DEFAULT_TIMEOUT_MS } = options

  async function request<T>(method: Method, path: string, { body, auth = true }: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {}
    const token = auth ? getToken() : null
    if (token) headers.Authorization = `Bearer ${token}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'

    let response: Response
    try {
      // Read on every call, so a test can swap `fetch` after the client is made.
      response = await (options.fetch ?? fetch)(baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      throw new ApiError('network', 'Cannot reach the server')
    }

    if (response.status === 204) return undefined as T

    let parsed: unknown
    try {
      parsed = await response.json()
    } catch {
      parsed = undefined
    }
    if (!response.ok) throw errorFromResponse(response.status, parsed)
    if (parsed === undefined) throw new ApiError('internal', 'The server sent an answer that is not JSON', response.status)
    return parsed as T
  }

  const round = (roundId: string) => `/api/rounds/${encodeURIComponent(roundId)}`
  const poi = (poiId: string) => `/api/admin/pois/${encodeURIComponent(poiId)}`
  const pool = (bossId: string) => `/api/admin/pools/${encodeURIComponent(bossId)}`

  return {
    register: (body) => request('POST', '/api/players', { body, auth: false }),
    scan: (body) => request('POST', '/api/scan', { body }),
    me: () => request('GET', '/api/me'),
    setEmail: (body) => request('PUT', '/api/me/email', { body }),
    answer: (roundId, body) => request('POST', `${round(roundId)}/answer`, { body }),
    leave: (roundId) => request('POST', `${round(roundId)}/leave`),
    fight: (poiId) => request('POST', `/api/pois/${encodeURIComponent(poiId)}/fight`),
    saveWithGoogle: (body) => request('POST', '/api/me/google', { body }),
    signInWithGoogle: (body) => request('POST', '/api/login/google', { body, auth: false }),

    display: () => request('GET', '/api/display', { auth: false }),

    pair: (body) => request('POST', '/api/tablet/pair', { body, auth: false }),
    tablet: () => request('GET', '/api/tablet'),

    login: (body) => request('POST', '/api/admin/login', { body, auth: false }),
    getConfig: () => request('GET', '/api/admin/config'),
    putConfig: (body) => request('PUT', '/api/admin/config', { body }),
    startGame: () => request('POST', '/api/admin/game/start'),
    pauseGame: () => request('POST', '/api/admin/game/pause'),
    resumeGame: () => request('POST', '/api/admin/game/resume'),
    resetMap: () => request('POST', '/api/admin/game/reset-map'),
    wipeGame: (body) => request('POST', '/api/admin/game/wipe', { body }),
    listPOIs: () => request('GET', '/api/admin/pois'),
    putPOI: (poiId, body) => request('PUT', poi(poiId), { body }),
    deletePOI: (poiId) => request('DELETE', poi(poiId)),
    createPairingCode: (poiId) => request('POST', `${poi(poiId)}/pairing-code`),
    listPools: () => request('GET', '/api/admin/pools'),
    getPool: (bossId) => request('GET', pool(bossId)),
    putPool: (bossId, body) => request('PUT', pool(bossId), { body }),
    getStats: () => request('GET', '/api/admin/stats'),
    getPrizes: () => request('GET', '/api/admin/prizes'),
  }
}
