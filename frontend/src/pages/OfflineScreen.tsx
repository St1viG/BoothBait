import { Button, Panel } from '../components/ui/index.ts'
import { useGameActions } from '../store/index.ts'

/** Shown when the server cannot be reached at all. */
export function OfflineScreen() {
  const actions = useGameActions()
  return (
    <Panel heading="Cannot reach the game">
      <div className="app__stack">
        <p className="app__lead">Check your Wi-Fi or mobile data. Your account and points are safe on the server.</p>
        <Button block onClick={() => void actions.refresh()}>
          Try again
        </Button>
      </div>
    </Panel>
  )
}
