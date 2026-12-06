import type { CSSProperties } from 'react'
import type { LeaderboardEntry } from '../../types/index.ts'
import { playerColour } from '../hub/hubView.ts'
import { BoothIcon } from './BoothIcon.tsx'
import { barShare, placeName } from './boothView.ts'

export interface BoothRanksProps {
  entries: LeaderboardEntry[]
  /** How many places fit on the board. */
  limit?: number
}

/**
 * The high-score table. Each player has the colour their flags have on the map, so the two can be
 * matched from across the hall, and a bar of their score against the leader's.
 */
export function BoothRanks({ entries, limit = 10 }: BoothRanksProps) {
  const shown = entries.slice(0, limit)
  const top = shown.length > 0 ? shown[0]!.score : 0
  return (
    <section className="booth-panel booth-ranks" aria-labelledby="booth-ranks">
      <h2 className="booth-panel__tab" id="booth-ranks">
        High scores
      </h2>
      {shown.length === 0 ? (
        <p className="booth-ranks__empty">
          No players yet.
          <br />
          Be the first!
        </p>
      ) : (
        <ol className="booth-ranks__list">
          {shown.map((entry, index) => {
            const colour = playerColour(entry.playerId, undefined)
            const style = { '--player': colour, '--share': barShare(entry.score, top) } as CSSProperties
            return (
              <li key={entry.playerId} className="booth-ranks__row" data-place={entry.rank <= 3 ? entry.rank : undefined} style={style}>
                {/* One crown, even when several players share the first place. */}
                {index === 0 && <BoothIcon name="crown" size={24} className="booth-ranks__crown" />}
                <span className="booth-ranks__rank">{placeName(entry.rank)}</span>
                <span className="booth-ranks__who">
                  <span className="booth-ranks__name">{entry.username}</span>
                  <span className="booth-ranks__bar" aria-hidden="true" />
                </span>
                <span className="booth-ranks__flags">
                  {entry.flagsHeld > 0 && (
                    <>
                      <span className="booth-ranks__cloth" aria-hidden="true" />
                      <span>{entry.flagsHeld}</span>
                      <span className="wood-sr">{entry.flagsHeld === 1 ? ' flag held' : ' flags held'}</span>
                    </>
                  )}
                </span>
                <span className="booth-ranks__score">{entry.score.toLocaleString('en-US')}</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
