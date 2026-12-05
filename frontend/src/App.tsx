import { useState } from 'react'
import './pages/app.css'
import './assets/ui/theme.css'
import { AppScreen, pickScreen, useRoute } from './pages/index.ts'
import { StatusBanner } from './pages/StatusBanner.tsx'
import { useGameState } from './store/index.ts'

/** The player's phone app. Which screen shows follows from the game state; see `pages/screens.ts`. */
function App() {
  const state = useGameState()
  const route = useRoute()
  const [emailSkipped, setEmailSkipped] = useState(false)
  const screen = pickScreen(state, route, { emailSkipped })

  return (
    <main className="bb-root app">
      <StatusBanner />
      <AppScreen screen={screen} onSkipEmail={() => setEmailSkipped(true)} />
    </main>
  )
}

export default App
