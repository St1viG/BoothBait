import { createHash } from 'node:crypto'
import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Duplex } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { createServer as createViteServer, loadConfigFromFile, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const root = fileURLToPath(new URL('.', import.meta.url))
const configFile = fileURLToPath(new URL('./vite.config.ts', import.meta.url))

interface ReceivedRequest {
  method: string | undefined
  url: string | undefined
  headers: IncomingHttpHeaders
  body: string
}

// Stands in for the Go server and records what reaches it.
const received: ReceivedRequest[] = []
const sockets = new Set<Duplex>()
const backend = createServer((request, response) => {
  let body = ''
  request.on('data', (chunk) => (body += chunk))
  request.on('end', () => {
    received.push({ method: request.method, url: request.url, headers: request.headers, body })
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify({ from: 'backend' }))
  })
})

// Accepts a WebSocket and sends one short text message.
backend.on('upgrade', (request, socket) => {
  received.push({ method: request.method, url: request.url, headers: request.headers, body: '' })
  sockets.add(socket)
  const accept = createHash('sha1')
    .update(`${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64')
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\nConnection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
  )
  const message = Buffer.from('hello')
  socket.write(Buffer.concat([Buffer.from([0x81, message.length]), message]))
})

let vite: ViteDevServer
let frontendHost: string

beforeAll(async () => {
  await new Promise<void>((resolve) => backend.listen(0, '127.0.0.1', resolve))
  vi.stubEnv('BACKEND_URL', `http://127.0.0.1:${(backend.address() as AddressInfo).port}`)

  vite = await createViteServer({
    root,
    configFile,
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0 },
    optimizeDeps: { noDiscovery: true },
  })
  await vite.listen()
  frontendHost = `127.0.0.1:${(vite.httpServer!.address() as AddressInfo).port}`
})

afterAll(async () => {
  vi.unstubAllEnvs()
  sockets.forEach((socket) => socket.destroy())
  await vite?.close()
  backend.close()
})

beforeEach(() => {
  received.length = 0
})

describe('dev server proxy', () => {
  it.each(['/health', '/health?probe=1', '/api/players', '/api/pois/3/scan?code=abc'])(
    'forwards %s to the backend with the path unchanged',
    async (path) => {
      const response = await fetch(`http://${frontendHost}${path}`)

      expect(await response.json()).toEqual({ from: 'backend' })
      expect(received.map((request) => request.url)).toEqual([path])
    },
  )

  it('forwards the method, headers and body, and keeps the original Host', async () => {
    await fetch(`http://${frontendHost}/api/players`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: '{"username":"ana"}',
    })

    expect(received).toHaveLength(1)
    expect(received[0].method).toBe('POST')
    expect(received[0].body).toBe('{"username":"ana"}')
    expect(received[0].headers.authorization).toBe('Bearer token')
    expect(received[0].headers.host).toBe(frontendHost)
  })

  it('forwards WebSocket connections under /api/', async () => {
    const socket = new WebSocket(`ws://${frontendHost}/api/ws`)
    const message = await new Promise((resolve, reject) => {
      socket.onmessage = (event) => resolve(event.data)
      socket.onerror = () => reject(new Error('WebSocket failed'))
    })
    socket.close()

    expect(message).toBe('hello')
    expect(received.map((request) => request.url)).toEqual(['/api/ws'])
  })

  it.each(['/', '/healthbar.png', '/health-check', '/apiary'])(
    'does not forward %s',
    async (path) => {
      const response = await fetch(`http://${frontendHost}${path}`)
      await response.arrayBuffer()

      expect(received).toEqual([])
    },
  )
})

describe('backend address', () => {
  it('defaults to the local Go server', async () => {
    vi.stubEnv('BACKEND_URL', '')

    const loaded = await loadConfigFromFile({ command: 'serve', mode: 'development' }, configFile, root)

    expect(loaded?.config.server?.proxy).toMatchObject({
      '/api/': { target: 'http://localhost:8080', ws: true },
      '^/health(\\?|$)': { target: 'http://localhost:8080' },
    })
  })
})
