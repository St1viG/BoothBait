import { useRef, useState } from 'react'
import './pages/app.css'
import './assets/ui/theme.css'
import { useScreenFocus } from './hooks/useScreenFocus.ts'
import { AppScreen, pickScreen, useRoute } from './pages/index.ts'
import { StatusBanner } from './pages/StatusBanner.tsx'
import { useGameState } from './store/index.ts'

/** The player's phone app. Which screen shows follows from the game state; see `pages/screens.ts`. */
function App() {
  const state = useGameState()
  const route = useRoute()
  const [emailSkipped, setEmailSkipped] = useState(false)
  const screen = pickScreen(state, route, { emailSkipped })
  const root = useRef<HTMLElement>(null)
  useScreenFocus(root, screen.name, screen.name !== 'battle')

  return (
    <main className="bb-root app" ref={root}>
      <StatusBanner />
      <AppScreen screen={screen} onSkipEmail={() => setEmailSkipped(true)} />
    </main>
  )
}

export default App
