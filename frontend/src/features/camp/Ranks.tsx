import type { DisplaySnapshot } from '../../types/index.ts'
import { countOf } from './campView.ts'

/** The rank's ink: gold, silver and bronze for the first three. */
const PODIUM = ['#9a5a14', '#5e5a66', '#8a4a24']

/** The whole leaderboard on a scroll, with the player's own line marked. */
export function Ranks({ venue, error, onRetry, me }: { venue: DisplaySnapshot | null; error: string | null; onRetry: () => void; me: string | undefined }) {
  const entries = venue?.leaderboard ?? null
  return (
    <section className="wood-paper wood-scroll wood-pop camp-ranks" aria-labelledby="camp-ranks">
      <div className="camp-ranks__head">
        <h2 className="wood-hd" id="camp-ranks">
          Leaderboard
        </h2>
        {entries && <span className="wood-lbl wood-ink2">{countOf(entries.length, 'player')}</span>}
      </div>
      {/* A ranking that has arrived stays up when a later request fails. */}
      {entries ? (
        entries.length === 0 ? (
          <p className="camp-empty">No players yet. Be the first!</p>
        ) : (
          <ol className="camp-ranks__list">
            {entries.map((entry) => (
              <li key={entry.playerId} className="camp-ranks__row" data-me={entry.playerId === me || undefined}>
                <span className="wood-hd camp-ranks__rank" style={{ color: entry.rank <= 3 ? PODIUM[entry.rank - 1] : undefined }}>
                  {entry.rank}
                </span>
                <span className="camp-ranks__name">{entry.username}</span>
                <span className="wood-ink2 camp-ranks__flags">{countOf(entry.flagsHeld, 'flag')}</span>
                <span className="camp-ranks__score">{entry.score.toLocaleString('en-US')}</span>
              </li>
            ))}
          </ol>
        )
      ) : error ? (
        <div className="camp-empty">
          <p role="alert">{error}</p>
          <button type="button" className="wood-btn wood-plank camp-retry" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <p className="camp-empty" role="status">
          Loading the ranking…
        </p>
      )}
    </section>
  )
}
