import { Icon } from '../../components/ui/index.ts'
import type { Game, Stats, UnixMs } from '../../types'
import { gameStatusLine } from './gameStatus.ts'

export interface StatusBarProps {
  game: Game
  stats: Stats
  serverNow: UnixMs
  /** Shown while the connection is down. */
  offline?: boolean
}

/** The top line of the display: game state and live numbers. */
export function StatusBar({ game, stats, serverNow, offline = false }: StatusBarProps) {
  const line = gameStatusLine(game, serverNow)
  return (
    <header className="bb-display__status" data-tone={line.tone}>
      <h1 className="bb-display__title">BoothBait</h1>
      <p className="bb-display__line">
        <Icon name={line.icon} /> {line.text}
      </p>
      <p className="bb-display__stats">
        <span>
          <Icon name="players" label="players" /> {stats.players}
        </span>
        <span>
          <Icon name="sword" label="fights now" /> {stats.activeRounds}
        </span>
        {offline && <span className="bb-display__offline">reconnecting…</span>}
      </p>
    </header>
  )
}
