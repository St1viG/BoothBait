import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../App.tsx'
import { createMockBackend } from '../api/mock/server.ts'
import { createGameStore, createMemoryStorage, GameProvider } from '../store/index.ts'

function render(token: string | null = null) {
  const storage = createMemoryStorage()
  if (token) storage.setItem('bb.token', token)
  const store = createGameStore({
    storage,
    backend: (getToken) => createMockBackend({ getToken, latencyMs: 0 }),
  })
  return renderToStaticMarkup(
    <GameProvider store={store}>
      <App />
    </GameProvider>,
  )
}

describe('App', () => {
  it('shows the title menu to a visitor who has not registered', () => {
    const html = render()
    expect(html).toContain('Dungeon')
    expect(html).toContain('app--menu')
    expect(html).toContain('bb-root')
  })

  it('waits for the server when it holds a token', () => {
    expect(render('some-token')).toContain('Connecting')
  })
})
