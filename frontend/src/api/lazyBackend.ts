import type { ApiClient, Backend, LiveConnection, LiveHandlers, LiveTransport } from './types.ts'
import type { Hello } from '../types/index.ts'

/**
 * A backend that is still being loaded: calls wait for it and then go to it. This is how the
 * mock server stays out of the first download of a real visit (`?mock=1` loads it on demand,
 * and a production player never does). The app is told nothing but the usual things: requests
 * take a moment longer, and a connection that is asked for opens once the backend is there.
 */
export function lazyBackend<B extends Backend>(load: () => Promise<B>, onLoaded?: (backend: B) => void): Backend {
  const loading = load().then((backend) => {
    onLoaded?.(backend)
    return backend
  })
  // Someone who never asks for a request would not hear of a failed load; the first request does.
  loading.catch(() => {})

  const api = new Proxy({} as ApiClient, {
    get(_target, method) {
      // Not a thenable, and no symbols: an `await api` or a `console.log(api)` must not start a request.
      if (typeof method !== 'string' || method === 'then') return undefined
      return async (...args: unknown[]) => {
        const backend = await loading
        return (backend.api as unknown as Record<string, (...args: unknown[]) => unknown>)[method](...args)
      }
    },
  })

  const live: LiveTransport = {
    connect(hello: Hello, handlers: LiveHandlers): LiveConnection {
      let connection: LiveConnection | null = null
      let closed = false
      handlers.onStatus('connecting')
      loading.then(
        (backend) => {
          // Closed before the backend arrived: never open.
          if (!closed) connection = backend.live.connect(hello, handlers)
        },
        () => {
          if (!closed) handlers.onStatus('closed')
        },
      )
      return {
        close() {
          closed = true
          connection?.close()
        },
        wake() {
          connection?.wake()
        },
      }
    },
  }

  return { api, live }
}
