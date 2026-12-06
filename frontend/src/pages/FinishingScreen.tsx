import { Panel } from '../components/ui/index.ts'

/** The fight is over for the player, and the server's result is about to arrive. */
export function FinishingScreen() {
  return (
    <Panel heading="Fight over">
      <p className="app__lead app-busy" role="status">
        Counting up your result…
      </p>
    </Panel>
  )
}
