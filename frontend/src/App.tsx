import { type ReactNode, useRef, useState } from 'react'
import './pages/app.css'
import './assets/ui/theme.css'
import { useScreenFocus } from './hooks/useScreenFocus.ts'
import { AppScreen, focusKey, pickScreen, useRoute } from './pages/index.ts'
import { StatusBanner } from './pages/StatusBanner.tsx'
import { useGameActions, useGameState } from './store/index.ts'

/**
 * The player's phone app. Which screen shows follows from the game state; see `pages/screens.ts`.
 * `home` takes the place of the title menu, which is how test mode gets its own menu.
 */
function App({ home }: { home?: ReactNode }) {
  const state = useGameState()
  const route = useRoute()
  const actions = useGameActions()
  // "Later" is kept for the player, so a reload does not ask again and a new player is asked.
  const emailSkipped = state.profile !== null && state.emailSkippedFor === state.profile.id
  const screen = pickScreen(state, route, { emailSkipped })
  // While a screen's code downloads, the placeholder is the screen; focus moves again once the real one is there.
  const [pending, setPending] = useState(false)
  const root = useRef<HTMLElement>(null)
  // The title menu, the hub, the dungeons and the venue map have layouts of their own that reach the edges of the screen; every other screen is a padded column.
  const fullBleed = (screen.name === 'menu' || screen.name === 'hub' || screen.name === 'dungeons' || screen.name === 'map') && !home
  useScreenFocus(root, focusKey(screen, pending), screen.name !== 'battle')

  return (
    <main className={fullBleed ? 'bb-root app app--menu' : 'bb-root app'} ref={root}>
      <StatusBanner />
      <AppScreen screen={screen} home={home} onSkipEmail={actions.skipEmail} onPending={setPending} />
    </main>
  )
}

export default App
