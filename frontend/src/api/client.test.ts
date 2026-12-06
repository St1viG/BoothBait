import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from './client.ts'
import { ApiError, describeError, errorFromResponse } from './errors.ts'

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function clientWith(fetchMock: ReturnType<typeof vi.fn>, token: string | null = 'secret') {
  return createApiClient({ fetch: fetchMock as unknown as typeof fetch, getToken: () => token })
}

describe('requests', () => {
  it('sends the token as a bearer header and the body as JSON', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { ok: true }))
    await clientWith(fetchMock).answer('round 1', { seq: 2, choice: 1 })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/rounds/round%201/answer')
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"seq":2,"choice":1}')
    expect(init.headers).toMatchObject({ Authorization: 'Bearer secret', 'Content-Type': 'application/json' })
  })

  it('leaves the token out where the API takes none', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(201, {}))
    const client = clientWith(fetchMock)
    await client.register({ username: 'ana', code: 'abc', email: '', consent: false })
    await client.display()

    for (const [, init] of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect(init.headers).not.toHaveProperty('Authorization')
    }
  })

  it('scans without a token as an unregistered player', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, {}))
    await clientWith(fetchMock, null).scan({ code: 'abc' })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).not.toHaveProperty('Authorization')
  })

  it('sends no body when there is none', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, {}))
    await clientWith(fetchMock).leave('r1')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.body).toBeUndefined()
    expect(init.headers).not.toHaveProperty('Content-Type')
  })

  it('accepts an empty 204 answer', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    await expect(clientWith(fetchMock).deletePOI('a-b')).resolves.toBeUndefined()
  })
})

describe('errors', () => {
  it('turns an APIError body into an ApiError', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(409, { code: 'username_taken', message: 'taken' }))
    const error = await clientWith(fetchMock).register({ username: 'ana', code: 'x', email: '', consent: false }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'username_taken', status: 409, message: 'taken' })
  })

  it('reports a network failure', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(clientWith(fetchMock).me()).rejects.toMatchObject({ code: 'network' })
  })

  it('treats the dev proxy answering for a stopped backend as a network error', () => {
    expect(errorFromResponse(502, undefined)).toMatchObject({ code: 'network', retryable: true })
    expect(errorFromResponse(500, 'oops')).toMatchObject({ code: 'internal' })
    expect(errorFromResponse(401, undefined)).toMatchObject({ code: 'unauthorized', retryable: false })
  })

  it('keeps admin_disabled apart from a stopped backend, though both are 503', () => {
    expect(errorFromResponse(503, { code: 'admin_disabled', message: 'off' }).code).toBe('admin_disabled')
  })

  it('describes errors for players, and falls back to the server message', () => {
    expect(describeError(new ApiError('username_taken', 'x', 409))).toContain('taken')
    expect(describeError(new ApiError('unknown_boss', 'No pool for this boss', 400))).toBe('No pool for this boss')
    expect(describeError(new Error('boom'))).toBe('Something went wrong. Try again.')
  })
})
