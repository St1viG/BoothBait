import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { createBackend } from './api/index.ts'
import App from './App.tsx'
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

// The tablet runs apart from the player app: it has its own token and never
// needs the player's store.
const page = location.pathname === '/tablet' ? <TabletPage /> : playerApp()

createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
