import { createApiClient } from './client.ts'
import { lazyBackend } from './lazyBackend.ts'
import type { MockControl, MockOptions } from './mock/server.ts'
import { createLiveTransport } from './socket.ts'
import type { Backend } from './types.ts'
import { isOnline } from '../lib/mode.ts'

export { createApiClient } from './client.ts'
export { ApiError, describeError, isApiError, type ClientErrorCode } from './errors.ts'
// The mock itself is not exported from here: a static import would put it into every download.
// Tests import it from './mock/server.ts'; the app loads it with `createBackend` when asked to.
export type { MockControl } from './mock/server.ts'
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

/**
 * Mock settings a link can carry, for a browser test that cannot wait out the real
 * timings: `mockJoinMs=2000` shortens the join window and `mockBots=0` keeps the
 * bots away, so that a fight has the one player it is told about.
 */
export function mockOptionsFromSearch(search: string): Pick<MockOptions, 'joinWindowMs' | 'bots'> {
  const params = new URLSearchParams(search)
  const options: Pick<MockOptions, 'joinWindowMs' | 'bots'> = {}
  const joinMs = Number(params.get('mockJoinMs'))
  if (params.get('mockJoinMs') !== null && Number.isFinite(joinMs) && joinMs >= 1_000) options.joinWindowMs = joinMs
  if (params.get('mockBots') === '0') options.bots = false
  return options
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
    const mockOptions = mockOptionsFromSearch(location.search)
    return lazyBackend(
      () => import('./mock/server.ts').then(({ createMockBackend }) => createMockBackend({ getToken: options.getToken, storage, online: isOnline(), ...mockOptions })),
      (mock) => {
        window.bbMock = mock.control
      },
    )
  }
  return {
    api: createApiClient({ getToken: options.getToken }),
    live: createLiveTransport(),
  }
}

/** Whether the player app talks to the mock rather than the real server, as `createBackend` decides it. */
export function usesMock(): boolean {
  // Rendering outside a browser, as the tests do, there is no page to ask.
  if (typeof location === 'undefined') return false
  return shouldUseMock({ search: location.search, storage: safeStorage(), env: import.meta.env.VITE_MOCK })
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
