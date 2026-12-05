import { useCallback, useEffect, useState } from 'react'
import { describeError } from '../../api/index.ts'
import { Button, Panel } from '../../components/ui/index.ts'
import { useGameActions } from '../../store/index.ts'
import type { LeaderboardEntry } from '../../types/index.ts'
import { Leaderboard } from '../leaderboard/index.ts'
import { MenuButton } from './MenuButton.tsx'

const REFRESH_MS = 10_000

/** The ranking, asked for again while the page is looked at. */
export function LeaderboardScreen() {
  const actions = useGameActions()
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    () =>
      actions.leaderboard().then(
        (next) => {
          setEntries(next)
          setError(null)
        },
        (failure: unknown) => setError(describeError(failure)),
      ),
    [actions],
  )

  useEffect(() => {
    void load()
    const timer = setInterval(() => {
      if (!document.hidden) void load()
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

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
            <Button block onClick={() => void load()}>
              Try again
            </Button>
          </div>
        ) : (
          <p className="app__lead" role="status">
            Loading the ranking…
          </p>
        )}
      </Panel>
      <MenuButton />
    </>
  )
}
