import { createApiClient } from './client.ts'
import { createMockBackend, type MockControl } from './mock/server.ts'
import { createLiveTransport } from './socket.ts'
import type { Backend } from './types.ts'

export { createApiClient } from './client.ts'
export { ApiError, describeError, isApiError, type ClientErrorCode } from './errors.ts'
export { createMockBackend, MOCK_SCAN_SCENARIOS, type MockControl } from './mock/server.ts'
export { createLiveTransport } from './socket.ts'
export type {
  AdminApi,
  ApiClient,
  Backend,
  DisplayApi,
  LiveConnection,
  LiveHandlers,
  LiveStatus,
  LiveTransport,
  PlayerApi,
  TabletApi,
} from './types.ts'

const MOCK_KEY = 'bb.mock'

interface MockSwitch {
  /** The page's query string, for example `?mock=1`. */
  search: string
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
  /** `import.meta.env.VITE_MOCK`. */
  env?: string
}

/**
 * Whether to use the mock server instead of the backend. `?mock=1` turns it on and
 * `?mock=0` off, and the choice is kept for the next visit. Without either,
 * `VITE_MOCK=1` in the environment decides.
 */
export function shouldUseMock({ search, storage, env }: MockSwitch): boolean {
  const asked = new URLSearchParams(search).get('mock')
  try {
    if (asked === '1') storage?.setItem(MOCK_KEY, '1')
    if (asked === '0') storage?.removeItem(MOCK_KEY)
    if (asked === '1') return true
    if (asked === '0') return false
    if (storage?.getItem(MOCK_KEY) === '1') return true
  } catch {
    // Private mode can refuse storage; then only the query string and environment count.
  }
  return asked === null && env === '1'
}

declare global {
  interface Window {
    /** Switches for trying the app against the mock by hand. Only set while the mock is used. */
    bbMock?: MockControl
  }
}

/** The backend the app talks to: the real server, or the mock when `shouldUseMock` says so. */
export function createBackend(options: { getToken: () => string | null }): Backend {
  const storage = safeStorage()
  if (shouldUseMock({ search: location.search, storage, env: import.meta.env.VITE_MOCK })) {
    const mock = createMockBackend({ getToken: options.getToken, storage })
    window.bbMock = mock.control
    return mock
  }
  return {
    api: createApiClient({ getToken: options.getToken }),
    live: createLiveTransport(),
  }
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
