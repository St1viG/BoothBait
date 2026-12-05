import { createMockBackend, type MockBackend, type MockOptions } from '../../api/mock/server.ts'
import { createGameStore, createMemoryStorage, type GameStore } from '../../store/index.ts'
import { POOLS } from './pools.ts'

// Where the store looks for a token (`store/persist.ts`); the test fails if that moves.
const TOKEN_KEY = 'bb.token'

export const TEST_PLAYER = { username: 'Tester', token: 'test-mode' }

/** Long enough to see who is in the round, short enough not to wait for it. */
export const TEST_JOIN_MS = 3_000

/**
 * A game for one person trying the fights: the mock server in the page, with a player who is
 * already signed in, the real question pools, no bots and nothing to wait for. Nothing is kept,
 * and the token of the normal app is left alone.
 */
export function createTestGame(options: Pick<MockOptions, 'latencyMs'> = {}): { store: GameStore; mock: MockBackend } {
  const storage = createMemoryStorage()
  storage.setItem(TOKEN_KEY, TEST_PLAYER.token)
  let mock!: MockBackend
  const store = createGameStore({
    storage,
    backend: (getToken) => {
      mock = createMockBackend({
        ...options,
        getToken,
        player: TEST_PLAYER,
        unlimited: true,
        bots: false,
        joinWindowMs: TEST_JOIN_MS,
        questions: POOLS,
      })
      return mock
    },
  })
  return { store, mock }
}
