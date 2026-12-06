import { Panel } from '../components/ui/index.ts'
import { useGame } from '../store/index.ts'

/** Shown until the server has said where the player stands. */
export function LoadingScreen() {
  const hint = useGame((state) => state.hint)
  return (
    <Panel heading="Connecting">
      <p className="app__lead app-busy" role="status">
        {hint ? 'Going back to your fight…' : 'Loading the game…'}
      </p>
    </Panel>
  )
}
