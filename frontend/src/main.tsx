import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { createBackend } from './api/index.ts'
import App from './App.tsx'
import { AdminPage } from './features/admin/index.ts'
import { DisplayPage } from './features/display/index.ts'
import { TabletPage } from './features/tablet/index.ts'
import { browserStorage, createGameStore, GameProvider } from './store/index.ts'

/** The player's phone app, with its store. */
function playerApp(): ReactNode {
  const store = createGameStore({
    backend: (getToken) => createBackend({ getToken }),
    storage: browserStorage(),
  })
  return (
    <GameProvider store={store}>
      <App />
    </GameProvider>
  )
}

/** Pages that run apart from the player app: they have their own token, or none, and never need the player's store. */
function pageFor(path: string): ReactNode {
  if (path === '/tablet') return <TabletPage />
  if (path === '/display') return <DisplayPage />
  if (path === '/admin') return <AdminPage />
  return playerApp()
}

const page = pageFor(location.pathname)

createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
