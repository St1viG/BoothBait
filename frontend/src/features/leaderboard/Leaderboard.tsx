import { Icon } from '../../components/ui/index.ts'
import type { LeaderboardEntry } from '../../types'
import './leaderboard.css'

export interface LeaderboardProps {
  entries: LeaderboardEntry[]
  /** How many places to show. */
  limit?: number
}

/** The ranking of players by score, with the flags each one holds. */
export function Leaderboard({ entries, limit = 10 }: LeaderboardProps) {
  if (entries.length === 0) return <p className="bb-leaderboard__empty">No players yet. Be the first!</p>

  return (
    <ol className="bb-leaderboard">
      {entries.slice(0, limit).map((entry) => (
        <li key={entry.playerId} className="bb-leaderboard__row" data-place={entry.rank <= 3 ? entry.rank : undefined}>
          <span className="bb-leaderboard__rank">{entry.rank}</span>
          <span className="bb-leaderboard__name">{entry.username}</span>
          {entry.flagsHeld > 0 && (
            <span className="bb-leaderboard__flags" title={`${entry.flagsHeld} flags held`}>
              <Icon name="flag" size={18} label="flags held" />
              {entry.flagsHeld}
            </span>
          )}
          <span className="bb-leaderboard__score">{entry.score}</span>
        </li>
      ))}
    </ol>
  )
}
