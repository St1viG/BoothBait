import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createMockBackend } from '../../api/mock/server.ts'
import { createGameStore, createMemoryStorage, GameProvider } from '../../store/index.ts'
import { RegisterScreen } from './RegisterScreen.tsx'
import { checkUsername } from './username.ts'

describe('checkUsername', () => {
  it('trims and accepts 1 to 20 characters', () => {
    expect(checkUsername('  ana ')).toEqual({ ok: true, username: 'ana' })
    expect(checkUsername('x'.repeat(20))).toMatchObject({ ok: true })
  })

  it('refuses an empty name and a long one', () => {
    expect(checkUsername('   ')).toMatchObject({ ok: false })
    expect(checkUsername('x'.repeat(21))).toMatchObject({ ok: false })
  })

  it('counts characters, not code units', () => {
    expect(checkUsername('🦀'.repeat(20))).toMatchObject({ ok: true })
    expect(checkUsername('🦀'.repeat(21))).toMatchObject({ ok: false })
  })
})

describe('RegisterScreen', () => {
  it('asks for a name, an email and consent', () => {
    const store = createGameStore({
      storage: createMemoryStorage(),
      backend: (getToken) => createMockBackend({ getToken, latencyMs: 0 }),
    })
    const html = renderToStaticMarkup(
      <GameProvider store={store}>
        <RegisterScreen />
      </GameProvider>,
    )
    expect(html).toContain('for="username"')
    expect(html).toContain('for="email"')
    expect(html).toContain('name="consent"')
    expect(html).toContain('Play')
  })
})
