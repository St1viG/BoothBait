import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMockBackend } from '../../api/mock/server.ts'
import { RegisterScreen } from '../../features/register/RegisterScreen.tsx'
import { pickScreen } from '../../pages/screens.ts'
import { profile, snapshot } from '../../store/fixtures.ts'
import { createGameStore, createMemoryStorage, GameProvider, initialState, reduce } from '../../store/index.ts'
import type { Profile } from '../../types/index.ts'
import { googleEnabled } from './google.ts'

const CLIENT = '1234-abc.apps.googleusercontent.com'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('googleEnabled', () => {
  it('is on only in the online demo with a client id', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', CLIENT)
    expect(googleEnabled()).toBe(false)
    vi.stubEnv('VITE_GAME_MODE', 'online')
    expect(googleEnabled()).toBe(true)
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
    expect(googleEnabled()).toBe(false)
  })
})

describe('the prompt to save the account', () => {
  const fought = { ...profile.stats, bossesFought: ['clion'] }
  const screenFor = (overrides: Partial<Profile>, skipped = false) => {
    const state = reduce(initialState({ token: 'tok', ackedRoundId: null, hint: null }), {
      type: 'snapshot',
      snapshot: snapshot({ profile: { ...profile, ...overrides } }),
      receivedAt: 0,
    })
    return pickScreen(state, { name: 'hub' }, { emailSkipped: skipped }).name
  }

  it('shows once an online guest has fought, until they save or say later', () => {
    vi.stubEnv('VITE_GAME_MODE', 'online')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', CLIENT)
    expect(screenFor({ stats: fought })).toBe('save')
    expect(screenFor({ stats: fought }, true)).toBe('hub')
    expect(screenFor({ stats: fought, saved: true })).toBe('hub')
    expect(screenFor({})).toBe('hub')
  })

  it('never shows at the venue, nor online without Google', () => {
    expect(screenFor({ stats: fought })).not.toBe('save')
    vi.stubEnv('VITE_GAME_MODE', 'online')
    expect(screenFor({ stats: fought })).toBe('hub')
  })
})

describe('the registration screen', () => {
  const render = () => {
    const store = createGameStore({
      storage: createMemoryStorage(),
      backend: (getToken) => createMockBackend({ getToken, latencyMs: 0, online: true }),
    })
    return renderToStaticMarkup(
      <GameProvider store={store}>
        <RegisterScreen />
      </GameProvider>,
    )
  }

  it('offers a saved player to sign in with Google, online with a client id', () => {
    vi.stubEnv('VITE_GAME_MODE', 'online')
    expect(render()).not.toContain('Played before?')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', CLIENT)
    const html = render()
    expect(html).toContain('Played before?')
    expect(html).toContain('href="/privacy.html"')
  })
})

describe('the mock’s Google', () => {
  it('saves a guest, signs them in on another device, and keeps both devices', async () => {
    let token: string | null = null
    const mock = createMockBackend({ getToken: () => token, latencyMs: 0, bots: false, online: true })
    const guest = await mock.api.register({ username: 'Visitor', code: '', email: '', consent: false })
    token = guest.token

    await expect(mock.api.saveWithGoogle({ credential: 'forged' })).rejects.toMatchObject({ code: 'google_invalid' })
    const saved = await mock.api.saveWithGoogle({ credential: 'mock:g-1' })
    expect(saved.saved).toBe(true)

    token = null
    await expect(mock.api.signInWithGoogle({ credential: 'mock:g-2' })).rejects.toMatchObject({ code: 'account_not_found' })
    const signedIn = await mock.api.signInWithGoogle({ credential: 'mock:g-1' })
    expect(signedIn.profile.id).toBe(guest.profile.id)
    expect(signedIn.token).not.toBe(guest.token)

    for (const device of [guest.token, signedIn.token]) {
      token = device
      expect((await mock.api.me()).profile.username).toBe('Visitor')
    }

    // Another guest cannot take the account.
    token = null
    const other = await mock.api.register({ username: 'Other', code: '', email: '', consent: false })
    token = other.token
    await expect(mock.api.saveWithGoogle({ credential: 'mock:g-1' })).rejects.toMatchObject({ code: 'google_taken' })
    mock.control.dispose()
  })

  it('refuses at the venue, as the server does', async () => {
    const mock = createMockBackend({ getToken: () => null, latencyMs: 0, bots: false })
    await expect(mock.api.signInWithGoogle({ credential: 'mock:g-1' })).rejects.toMatchObject({ code: 'online_only' })
  })
})

describe('the store', () => {
  it('signs a guest device in as the saved player, leaving the guest behind', async () => {
    vi.stubEnv('VITE_GAME_MODE', 'online')
    const storage = createMemoryStorage()
    // One mock for both "devices", as one server would be.
    let current: (() => string | null) | null = null
    const mock = createMockBackend({ getToken: () => current?.() ?? null, latencyMs: 0, bots: false, online: true })
    const phone = createGameStore({
      storage,
      backend: (getToken) => {
        current = getToken
        return { api: mock.api, live: mock.live }
      },
    })
    phone.start()
    await phone.actions.register('Saved', '', false)
    await phone.actions.saveWithGoogle('mock:g-1')
    expect(phone.getState().profile?.saved).toBe(true)
    phone.stop()

    const laptop = createGameStore({
      storage: createMemoryStorage(),
      backend: (getToken) => {
        current = getToken
        return { api: mock.api, live: mock.live }
      },
    })
    laptop.start()
    await laptop.actions.register('Guest', '', false)
    await laptop.actions.signInWithGoogle('mock:g-1')
    expect(laptop.getState().profile?.username).toBe('Saved')
    expect(laptop.getState().token).not.toBe(phone.getState().token)
    laptop.stop()
    mock.control.dispose()
  })
})
