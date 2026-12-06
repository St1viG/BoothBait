import { Button, Panel } from '../../components/ui/index.ts'
import { useGameActions } from '../../store/index.ts'
import { Leaderboard } from '../leaderboard/index.ts'
import { HubButton } from './HubButton.tsx'
import { MenuButton } from './MenuButton.tsx'
import { usePolled } from '../../hooks/usePolled.ts'

/** The ranking, asked for again while the page is looked at. */
export function LeaderboardScreen() {
  const actions = useGameActions()
  const { data: entries, error, load } = usePolled(actions.leaderboard)

  return (
    <>
      <h1 className="app__title">Leaderboard</h1>
      <Panel>
        {/* A ranking that has arrived stays up when a later request fails. */}
        {entries ? (
          <Leaderboard entries={entries} />
        ) : error ? (
          <div className="app__stack">
            <p className="app__error" role="alert">
              {error}
            </p>
            <Button block onClick={load}>
              Try again
            </Button>
          </div>
        ) : (
          <p className="app__lead" role="status">
            Loading the ranking…
          </p>
        )}
      </Panel>
      <HubButton />
      <MenuButton />
    </>
  )
}
