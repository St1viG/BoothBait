import { createServer, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { readRepoFile } from '../../tests/contract-schema.ts'
import { createApiClient } from './client.ts'
import { ApiError } from './errors.ts'
import type { ApiClient } from './types.ts'

/**
 * `createApiClient` against a real HTTP server that plays the Go server: it checks
 * what goes out (method, path, headers, the exact JSON body) and what comes back
 * (documented answers, `204`, error bodies). The paths are compared with the
 * `Route` constants of `backend/internal/model/api.go`.
 */

interface Received {
  method: string
  url: string
  headers: IncomingHttpHeaders
  body: string
}

interface Reply {
  status: number
  /** Sent as it is, so that a test can send what is not JSON. */
  body?: string
  /** The server waits this long before it answers. */
  delayMs?: number
}

let server: Server
let baseUrl: string
let received: Received[]
let reply: Reply
let token: string | null

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
      received.push({ method: request.method ?? '', url: request.url ?? '', headers: request.headers, body })
      setTimeout(() => {
        response.statusCode = reply.status
        if (reply.body !== undefined) response.setHeader('Content-Type', 'application/json')
        response.end(reply.body)
      }, reply.delayMs ?? 0)
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
})

beforeEach(() => {
  received = []
  reply = { status: 200, body: '{"ok":true}' }
  token = 'tok-123'
})

const client = (options: { timeoutMs?: number; baseUrl?: string } = {}): ApiClient =>
  createApiClient({ baseUrl, getToken: () => token, ...options })

const last = () => received[received.length - 1]

/** The body as sent: JSON that parses and holds exactly these fields, in this order. */
function expectBody(expected: unknown) {
  expect(last().body).toBe(JSON.stringify(expected))
  expect(last().headers['content-type']).toBe('application/json')
}

function expectNoBody() {
  expect(last().body).toBe('')
  expect(last().headers['content-type']).toBeUndefined()
}

describe('player endpoints', () => {
  it('register: POST /api/players with the username, email and consent, and no token', async () => {
    reply = { status: 201, body: '{"token":"t"}' }
    await expect(client().register({ username: 'ana', code: 'abc', email: '', consent: false })).resolves.toEqual({ token: 't' })
    expect(last()).toMatchObject({ method: 'POST', url: '/api/players' })
    expectBody({ username: 'ana', code: 'abc', email: '', consent: false })
    expect(last().headers.authorization).toBeUndefined()
  })

  it('scan: POST /api/scan with the code, with the token if there is one', async () => {
    await client().scan({ code: 'c0de' })
    expect(last()).toMatchObject({ method: 'POST', url: '/api/scan' })
    expectBody({ code: 'c0de' })
    expect(last().headers.authorization).toBe('Bearer tok-123')

    token = null
    await client().scan({ code: 'c0de' })
    expect(last().headers.authorization).toBeUndefined()
  })

  it('me: GET /api/me with the token and no body', async () => {
    await client().me()
    expect(last()).toMatchObject({ method: 'GET', url: '/api/me' })
    expect(last().headers.authorization).toBe('Bearer tok-123')
    expectNoBody()
  })

  it('setEmail: PUT /api/me/email with the address and the consent', async () => {
    await client().setEmail({ email: 'ana@example.com', consent: true })
    expect(last()).toMatchObject({ method: 'PUT', url: '/api/me/email' })
    expectBody({ email: 'ana@example.com', consent: true })
    expect(last().headers.authorization).toBe('Bearer tok-123')
  })

  it('answer: POST /api/rounds/{roundId}/answer with seq and choice as whole numbers', async () => {
    await client().answer('round-7', { seq: 3, choice: 0 })
    expect(last()).toMatchObject({ method: 'POST', url: '/api/rounds/round-7/answer' })
    expectBody({ seq: 3, choice: 0 })
    expect(last().body).toContain('"choice":0')
    expect(last().headers.authorization).toBe('Bearer tok-123')
  })

  it('leave: POST /api/rounds/{roundId}/leave with no body', async () => {
    await client().leave('round-7')
    expect(last()).toMatchObject({ method: 'POST', url: '/api/rounds/round-7/leave' })
    expectNoBody()
    expect(last().headers.authorization).toBe('Bearer tok-123')
  })

  it('display: GET /api/display without a token, which the display never has', async () => {
    await client().display()
    expect(last()).toMatchObject({ method: 'GET', url: '/api/display' })
    expect(last().headers.authorization).toBeUndefined()
    expectNoBody()
  })

  it('escapes what goes into a path', async () => {
    await client().leave('a/b c')
    expect(last().url).toBe('/api/rounds/a%2Fb%20c/leave')
  })

  it('returns the answer as the server sent it, with null kept', async () => {
    reply = { status: 200, body: '{"round":null,"retryAt":null,"list":[]}' }
    await expect(client().scan({ code: 'x' })).resolves.toStrictEqual({ round: null, retryAt: null, list: [] })
  })
})

describe('every route of the Go server', () => {
  const go = readRepoFile('backend/internal/model/api.go')
  const routes = [...go.matchAll(/^\s*Route\w+\s+=\s+"([A-Z]+ \/api\/[^"]*)"/gm)].map((row) => row[1])

  /** Each client call, with the ids it is given, so the paths can be turned back into patterns. */
  const calls: [(api: ApiClient) => Promise<unknown>][] = [
    [(api) => api.register({ username: 'u', code: 'c', email: '', consent: false })],
    [(api) => api.scan({ code: 'c' })],
    [(api) => api.me()],
    [(api) => api.setEmail({ email: 'a@b.c', consent: true })],
    [(api) => api.answer('R1', { seq: 1, choice: 0 })],
    [(api) => api.leave('R1')],
    [(api) => api.fight('P1')],
    [(api) => api.saveWithGoogle({ credential: 'c' })],
    [(api) => api.signInWithGoogle({ credential: 'c' })],
    [(api) => api.display()],
    [(api) => api.pair({ pairingCode: 'p' })],
    [(api) => api.tablet()],
    [(api) => api.login({ password: 'p' })],
    [(api) => api.getConfig()],
    [(api) => api.putConfig({ rounds: {}, combat: {}, scoring: {}, schedule: {}, prizes: [] } as never)],
    [(api) => api.startGame()],
    [(api) => api.pauseGame()],
    [(api) => api.resumeGame()],
    [(api) => api.resetMap()],
    [(api) => api.wipeGame({ confirm: 'WIPE' })],
    [(api) => api.listPOIs()],
    [(api) => api.putPOI('P1', { name: 'n', hint: '', kind: 'spot', bossId: null, capturable: true, mapX: 0.5, mapY: 0.5 })],
    [(api) => api.deletePOI('P1')],
    [(api) => api.createPairingCode('P1')],
    [(api) => api.listPools()],
    [(api) => api.getPool('B1')],
    [(api) => api.putPool('B1', { bossId: 'B1', bossName: 'B', questions: [] })],
    [(api) => api.getStats()],
    [(api) => api.getPrizes()],
  ]

  it('is called by exactly one client method each, with the right method and path', async () => {
    const api = client()
    const pattern = (call: Received) =>
      `${call.method} ${call.url.replace('/rounds/R1/', '/rounds/{roundId}/').replace(/\/pois\/P1/, '/pois/{poiId}').replace(/\/pools\/B1/, '/pools/{bossId}')}`
    const used: string[] = []
    for (const [call] of calls) {
      received = []
      reply = { status: 200, body: '{}' }
      await call(api)
      used.push(pattern(last()))
    }
    // The WebSocket route is not a REST call.
    expect(used.sort()).toEqual(routes.filter((route) => route !== 'GET /api/ws').sort())
  })

  it('sends the token to every endpoint that takes one, and to no other', async () => {
    const api = client()
    const withoutToken = new Set(['POST /api/players', 'GET /api/display', 'POST /api/tablet/pair', 'POST /api/admin/login', 'POST /api/login/google'])
    for (const [call] of calls) {
      received = []
      await call(api)
      const key = `${last().method} ${last().url.split('?')[0]}`
      const sent = last().headers.authorization
      if ([...withoutToken].includes(key)) expect(sent, key).toBeUndefined()
      else expect(sent, key).toBe('Bearer tok-123')
    }
  })

  it('sends the request bodies of docs/API.md with the exact field names', async () => {
    const api = client()
    await api.pair({ pairingCode: 'p' })
    expectBody({ pairingCode: 'p' })
    await api.login({ password: 'secret' })
    expectBody({ password: 'secret' })
    await api.wipeGame({ confirm: 'WIPE' })
    expectBody({ confirm: 'WIPE' })
    await api.putPOI('idea-lab', { name: 'Lab', hint: '', kind: 'spot', bossId: null, capturable: false, mapX: 0.1, mapY: 0.9 })
    expect(last()).toMatchObject({ method: 'PUT', url: '/api/admin/pois/idea-lab' })
    expectBody({ name: 'Lab', hint: '', kind: 'spot', bossId: null, capturable: false, mapX: 0.1, mapY: 0.9 })
  })
})

describe('answers', () => {
  it('treats 204 as success with nothing to read', async () => {
    reply = { status: 204 }
    await expect(client().deletePOI('idea-lab')).resolves.toBeUndefined()
    expect(last()).toMatchObject({ method: 'DELETE', url: '/api/admin/pois/idea-lab' })
  })

  it('turns an APIError body into an ApiError with the code, message and status', async () => {
    reply = { status: 409, body: '{"code":"username_taken","message":"Another player has the name"}' }
    const error = await client().register({ username: 'ana', code: 'c', email: '', consent: false }).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'username_taken', message: 'Another player has the name', status: 409, retryable: false })
  })

  it.each([
    [400, 'invalid_username'],
    [401, 'unauthorized'],
    [403, 'not_booth_code'],
    [404, 'round_not_found'],
    [410, 'code_expired'],
    [429, 'too_many_requests'],
    [500, 'internal'],
    [503, 'admin_disabled'],
  ])('keeps the code of the body on status %i', async (status, code) => {
    reply = { status, body: JSON.stringify({ code, message: 'm' }) }
    await expect(client().me()).rejects.toMatchObject({ code, status })
  })

  it('falls back to the status when an error has no APIError body', async () => {
    reply = { status: 401, body: 'nope' }
    await expect(client().me()).rejects.toMatchObject({ code: 'unauthorized', status: 401 })
    reply = { status: 500, body: '<html>oops</html>' }
    await expect(client().me()).rejects.toMatchObject({ code: 'internal', status: 500 })
    reply = { status: 404 }
    await expect(client().getPool('nope')).rejects.toMatchObject({ code: 'not_found' })
  })

  it('refuses a success that is not JSON', async () => {
    reply = { status: 200, body: 'hello' }
    await expect(client().me()).rejects.toMatchObject({ code: 'internal', status: 200 })
  })

  it('reports an unreachable server as a network error', async () => {
    const dead = createServer()
    await new Promise<void>((resolve) => dead.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${(dead.address() as AddressInfo).port}`
    await new Promise((resolve) => dead.close(resolve))
    await expect(client({ baseUrl: url }).me()).rejects.toMatchObject({ code: 'network', retryable: true })
  })

  it('reports a server that does not answer in time as a network error', async () => {
    reply = { status: 200, body: '{}', delayMs: 500 }
    await expect(client({ timeoutMs: 50 }).me()).rejects.toMatchObject({ code: 'network' })
  })
})
