import { lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { createBackend } from './api/index.ts'
import App from './App.tsx'
import { AdminPage } from './features/admin/index.ts'
import { BoothPage } from './features/booth/index.ts'
import { DisplayPage } from './features/display/index.ts'
import { TabletPage } from './features/tablet/index.ts'
import { asksForTestMode } from './features/test/testMode.ts'
import { startAnalytics } from './lib/analytics.ts'
import { startMusic } from './lib/sound.ts'
import { browserStorage, createGameStore, GameProvider } from './store/index.ts'

/** The player's phone app, with its store. */
function playerApp(): ReactNode {
  const store = createGameStore({
    backend: (getToken) => createBackend({ getToken }),
    storage: browserStorage(),
  })
  startMusic()
  return (
    <GameProvider store={store}>
      <App />
    </GameProvider>
  )
}

// Test mode is a tool for developing. The production build leaves it out, along with the
// question files it reads, which hold the answers.
const TestApp = import.meta.env.DEV ? lazy(() => import('./features/test/TestApp.tsx')) : null

/** Pages that run apart from the player app: they have their own token, or none, and never need the player's store. */
function pageFor(path: string): ReactNode {
  if (path === '/tablet') return <TabletPage />
  if (path === '/display') return <DisplayPage />
  if (path === '/admin') return <AdminPage />
  if (path === '/booth') return <BoothPage />
  if (TestApp && asksForTestMode(location.search, () => window.sessionStorage)) {
    return (
      <Suspense>
        <TestApp />
      </Suspense>
    )
  }
  return playerApp()
}

startAnalytics()

const page = pageFor(location.pathname)

createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
