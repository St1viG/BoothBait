import { type ReactNode, useRef, useState } from 'react'
import './pages/app.css'
import './assets/ui/theme.css'
import { useScreenFocus } from './hooks/useScreenFocus.ts'
import { AppScreen, focusKey, pickScreen, useRoute } from './pages/index.ts'
import { StatusBanner } from './pages/StatusBanner.tsx'
import { useGameState } from './store/index.ts'

/**
 * The player's phone app. Which screen shows follows from the game state; see `pages/screens.ts`.
 * `home` takes the place of the profile screen, which is how test mode gets its menu.
 */
function App({ home }: { home?: ReactNode }) {
  const state = useGameState()
  const route = useRoute()
  const [emailSkipped, setEmailSkipped] = useState(false)
  const screen = pickScreen(state, route, { emailSkipped })
  // While a screen's code downloads, the placeholder is the screen; focus moves again once the real one is there.
  const [pending, setPending] = useState(false)
  const root = useRef<HTMLElement>(null)
  useScreenFocus(root, focusKey(screen, pending), screen.name !== 'battle')

  return (
    <main className="bb-root app" ref={root}>
      <StatusBanner />
      <AppScreen screen={screen} home={home} onSkipEmail={() => setEmailSkipped(true)} onPending={setPending} />
    </main>
  )
}

export default App
