import type { Hello, ServerMessage } from '../types/index.ts'
import type { LiveConnection, LiveHandlers, LiveStatus, LiveTransport } from './types.ts'

/** The part of `WebSocket` the client uses, so a test can stand in for it. */
export interface SocketLike {
  readonly readyState: number
  send(data: string): void
  close(code?: number): void
  onopen: ((event: unknown) => void) | null
  onmessage: ((event: { data: unknown }) => void) | null
  onclose: ((event: { code: number }) => void) | null
  onerror: ((event: unknown) => void) | null
}

export interface LiveOptions {
  /** Defaults to `/api/ws` on the page's own host. */
  url?: string
  createSocket?: (url: string) => SocketLike
  /** The server pings every 10 s; this long without any message and the connection is replaced. */
  silenceMs?: number
  /** Delays between reconnects: `baseDelayMs`, doubling up to `maxDelayMs`, each with some jitter. */
  baseDelayMs?: number
  maxDelayMs?: number
  /** `wake` replaces a connection that has been quiet for this long. */
  wakeAfterMs?: number
  now?: () => number
  random?: () => number
}

const OPEN = 1
const CONNECTING = 0
const CLOSE_BAD_HELLO = 4400
const CLOSE_BAD_TOKEN = 4401

function defaultUrl(): string {
  const secure = location.protocol === 'https:'
  return `${secure ? 'wss' : 'ws'}://${location.host}/api/ws`
}

function parseMessage(data: unknown): ServerMessage | null {
  if (typeof data !== 'string') return null
  try {
    const message: unknown = JSON.parse(data)
    if (typeof message === 'object' && message !== null && typeof (message as ServerMessage).type === 'string') {
      return message as ServerMessage
    }
  } catch {
    // A frame that is not JSON is ignored.
  }
  return null
}

/**
 * The WebSocket of `docs/API.md`: says hello, passes every message on, and
 * reconnects by itself. Nothing is replayed after a reconnect, so the caller must
 * treat the snapshot that follows as the truth.
 */
export function createLiveTransport(options: LiveOptions = {}): LiveTransport {
  const {
    silenceMs = 25_000,
    baseDelayMs = 500,
    maxDelayMs = 8_000,
    wakeAfterMs = 12_000,
    now = Date.now,
    random = Math.random,
  } = options

  return {
    connect(hello: Hello, handlers: LiveHandlers): LiveConnection {
      const createSocket = options.createSocket ?? ((url: string) => new WebSocket(url) as SocketLike)
      const url = options.url ?? defaultUrl()

      let socket: SocketLike | null = null
      let stopped = false
      let attempt = 0
      let lastMessageAt = now()
      let silenceTimer: ReturnType<typeof setTimeout> | undefined
      let retryTimer: ReturnType<typeof setTimeout> | undefined
      let status: LiveStatus | null = null

      const setStatus = (next: LiveStatus) => {
        if (next === status) return
        status = next
        handlers.onStatus(next)
      }

      // Watches the current socket, from the moment it is made: one that never opens is as dead as one that falls silent.
      const armSilence = () => {
        clearTimeout(silenceTimer)
        const watched = socket
        silenceTimer = setTimeout(() => dropAndRetry(watched), silenceMs)
      }

      const detach = (target: SocketLike | null) => {
        if (!target) return
        target.onopen = target.onmessage = target.onclose = target.onerror = null
        try {
          target.close()
        } catch {
          // Already closed.
        }
      }

      const scheduleRetry = () => {
        clearTimeout(retryTimer)
        const delay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt) * (0.5 + random() / 2)
        attempt++
        setStatus('reconnecting')
        retryTimer = setTimeout(open, delay)
      }

      // Used when the connection is dead without having said so.
      function dropAndRetry(target: SocketLike | null) {
        if (stopped || target !== socket) return
        clearTimeout(silenceTimer)
        detach(target)
        socket = null
        scheduleRetry()
      }

      function open() {
        if (stopped) return
        setStatus(attempt === 0 ? 'connecting' : 'reconnecting')
        const next = createSocket(url)
        socket = next
        armSilence()
        next.onopen = () => {
          next.send(JSON.stringify(hello))
          armSilence()
        }
        next.onmessage = (event) => {
          const message = parseMessage(event.data)
          if (!message) return
          lastMessageAt = now()
          armSilence()
          // The first message is the snapshot, which means the hello was accepted.
          attempt = 0
          setStatus('open')
          handlers.onMessage(message)
        }
        next.onerror = () => {
          // `onclose` follows and does the work.
        }
        next.onclose = (event) => {
          if (stopped || next !== socket) return
          clearTimeout(silenceTimer)
          socket = null
          if (event.code === CLOSE_BAD_TOKEN) {
            stopped = true
            setStatus('closed')
            handlers.onRejected()
          } else if (event.code === CLOSE_BAD_HELLO) {
            // Our own hello was wrong; asking again would only repeat it.
            stopped = true
            setStatus('closed')
          } else {
            scheduleRetry()
          }
        }
      }

      open()

      return {
        close() {
          stopped = true
          clearTimeout(silenceTimer)
          clearTimeout(retryTimer)
          detach(socket)
          socket = null
          setStatus('closed')
        },
        wake() {
          if (stopped) return
          const alive = socket !== null && (socket.readyState === OPEN || socket.readyState === CONNECTING)
          if (alive && now() - lastMessageAt < wakeAfterMs) return
          clearTimeout(retryTimer)
          detach(socket)
          socket = null
          attempt = 0
          lastMessageAt = now()
          open()
        },
      }
    },
  }
}
