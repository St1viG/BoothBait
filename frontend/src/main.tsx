import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { createBackend } from './api/index.ts'
import App from './App.tsx'
import { browserStorage, createGameStore, GameProvider } from './store/index.ts'

const store = createGameStore({
  backend: (getToken) => createBackend({ getToken }),
  storage: browserStorage(),
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider store={store}>
      <App />
    </GameProvider>
  </StrictMode>,
)
