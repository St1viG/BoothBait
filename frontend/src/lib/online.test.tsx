import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/errors.ts'
import { createMockBackend } from '../api/mock/server.ts'
import { RegisterScreen } from '../features/register/RegisterScreen.tsx'
import { describeScan } from '../features/scan/index.ts'
import { SpotAction } from '../features/hub/HubScreen.tsx'
import { pickScreen } from '../pages/screens.ts'
import { poi, profile, scanResult, snapshot } from '../store/fixtures.ts'
import { createGameStore, createMemoryStorage, GameProvider, initialState, reduce } from '../store/index.ts'
import { readyState, renderWithState } from '../store/testing.tsx'
import { isOnline } from './mode.ts'
import { ScanButton } from './ScanButton.tsx'

/** Builds the app as the online demo would be built, for the rest of the test. */
const goOnline = () => vi.stubEnv('VITE_GAME_MODE', 'online')

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('isOnline', () => {
  it('is the venue game unless VITE_GAME_MODE says online', () => {
    vi.stubEnv('VITE_GAME_MODE', '')
    expect(isOnline()).toBe(false)
    vi.stubEnv('VITE_GAME_MODE', 'venue')
    expect(isOnline()).toBe(false)
    goOnline()
    expect(isOnline()).toBe(true)
  })
})

describe('a spot’s action', () => {
  const spot = { ...poi, holder: null }

  it('is a scan of its code at the venue', () => {
    const html = renderWithState(<SpotAction poi={spot} playerId={profile.id} />, readyState())
    expect(html).toContain('href="/scanner"')
    expect(html).toContain('Scan to claim')
  })

  it('is a tap on a button in the online demo, with no scanner', () => {
    goOnline()
    const html = renderWithState(<SpotAction poi={spot} playerId={profile.id} />, readyState())
    expect(html).not.toContain('/scanner')
    expect(html).toMatch(/<button[^>]*>.*Claim<\/button>/)
  })

  it('names the spot on the Dungeons’ sign, and says steal when the flag is held', () => {
    goOnline()
    const held = { ...spot, holder: { playerId: 'p2', username: 'bo', timeMs: 1, capturedAt: 0, passivePointsPerMinute: 10 } }
    const html = renderWithState(<SpotAction poi={held} playerId={profile.id} sign />, readyState())
    expect(html).toContain(`aria-label="Steal ${spot.name}"`)
  })
})

describe('the scanner button', () => {
  it('is there at the venue and gone online', () => {
    expect(renderToStaticMarkup(<ScanButton />)).toContain('Scan a rune stone')
    goOnline()
    expect(renderToStaticMarkup(<ScanButton />)).toBe('')
  })
})

describe('registration', () => {
  const render = () => {
    const store = createGameStore({
      storage: createMemoryStorage(),
      backend: (getToken) => createMockBackend({ getToken, latencyMs: 0, online: isOnline() }),
    })
    return renderToStaticMarkup(
      <GameProvider store={store}>
        <RegisterScreen />
      </GameProvider>,
    )
  }

  it('asks for a name alone in the online demo', () => {
    goOnline()
    const html = render()
    expect(html).toContain('for="username"')
    expect(html).not.toContain('for="email"')
    expect(html).not.toContain('name="consent"')
    expect(html).toContain('tap a boss on the Hub')
  })
})

describe('the email prompt', () => {
  const askedAfterAFight = () => {
    const state = reduce(initialState({ token: 'tok', ackedRoundId: null, hint: null }), {
      type: 'snapshot',
      snapshot: snapshot({ profile: { ...profile, needsEmail: true } }),
      receivedAt: 0,
    })
    return pickScreen(state, { name: 'home' }, { emailSkipped: false }).name
  }

  it('shows at the venue and never online', () => {
    expect(askedAfterAFight()).toBe('email')
    goOnline()
    expect(askedAfterAFight()).not.toBe('email')
  })
})

describe('the words for a refusal', () => {
  it('tell an online player to tap the spot again, not to scan', () => {
    goOnline()
    const cooldown = describeScan(scanResult({ outcome: 'cooldown', retryAt: 1_000 }))
    expect(cooldown.countdownDone).toContain('Tap the spot again')
    const running = describeScan(scanResult({ outcome: 'round_running' }))
    expect(running.body).toContain('tap the spot again')
    expect(running.body).not.toMatch(/scan/i)
  })
})

describe('the mock in the online demo', () => {
  async function call<T>(request: Promise<T>): Promise<T> {
    return request
  }

  it('registers a name alone and starts a fight from a tap', async () => {
    let token: string | null = null
    const mock = createMockBackend({ getToken: () => token, latencyMs: 0, bots: false, online: true })
    const registered = await call(mock.api.register({ username: 'Visitor', code: '', email: '', consent: false }))
    expect(registered.profile.emailStatus).toBe('none')
    token = registered.token

    const tapped = await call(mock.api.fight('pycharm-hall'))
    expect(tapped.outcome).toBe('joined')
    expect(tapped.round?.poiId).toBe('pycharm-hall')

    await expect(mock.api.fight('nowhere')).rejects.toMatchObject({ code: 'not_found' })
    mock.control.dispose()
  })

  it('refuses a tap at the venue, as the server does', async () => {
    const mock = createMockBackend({ getToken: () => null, latencyMs: 0, bots: false })
    await expect(mock.api.fight('pycharm-hall')).rejects.toBeInstanceOf(ApiError)
    await expect(mock.api.fight('pycharm-hall')).rejects.toMatchObject({ code: 'online_only' })
  })
})

describe('the store', () => {
  it('keeps a tap’s answer like a scan’s, so the join window follows', async () => {
    goOnline()
    const store = createGameStore({
      storage: createMemoryStorage(),
      backend: (getToken) => createMockBackend({ getToken, latencyMs: 0, bots: false, online: true }),
    })
    store.start()
    await store.actions.register('Visitor', '', false)
    const result = await store.actions.fight('pycharm-hall')
    expect(result.outcome).toBe('joined')
    expect(store.getState().scan?.result.poi.id).toBe('pycharm-hall')
    expect(store.getState().round?.poiId).toBe('pycharm-hall')
    store.stop()
  })
})
