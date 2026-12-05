import { Panel } from '../../components/ui/index.ts'
import type { UnixMs } from '../../types'
import { Leaderboard } from '../leaderboard/index.ts'
import { VenueMap } from '../map/index.ts'
import { type DisplayState, leadingQuestion, pickFeaturedRound } from './displayState.ts'
import { spriteScale } from './fight.ts'
import { FeedList } from './FeedList.tsx'
import { LiveFight } from './LiveFight.tsx'
import { StatusBar } from './StatusBar.tsx'
import './display.css'

export interface DisplayViewProps {
  state: DisplayState
  serverNow: UnixMs
  offline?: boolean
  /** Hides the cursor. */
  idle?: boolean
  /** Width of the screen, to size the boss sprite. */
  viewportWidth?: number
}

/** Everything the venue display shows: status, a live fight, the leaderboard, the map and the feed. */
export function DisplayView({ state, serverNow, offline = false, idle = false, viewportWidth = 1920 }: DisplayViewProps) {
  const { snapshot } = state
  const round = pickFeaturedRound(state, serverNow)
  const poi = round ? snapshot.pois.find((p) => p.id === round.poiId) : undefined
  // Stats arrive with snapshots only, but the display follows every round live.
  const stats = { ...snapshot.stats, activeRounds: snapshot.rounds.filter((r) => r.status === 'running').length }

  return (
    <div className={idle ? 'bb-root bb-display bb-display--idle' : 'bb-root bb-display'}>
      <StatusBar game={snapshot.game} stats={stats} serverNow={serverNow} offline={offline} />
      <Panel heading="Live fight" className="bb-display__fight">
        <LiveFight
          round={round}
          bossName={poi?.boss?.name ?? round?.bossId ?? ''}
          placeName={poi?.name ?? ''}
          question={round ? leadingQuestion(state, round.id) : null}
          answers={state.answers}
          serverNow={serverNow}
          spriteScale={spriteScale(viewportWidth)}
        />
      </Panel>
      <Panel heading="Leaderboard" className="bb-display__board">
        <Leaderboard entries={snapshot.leaderboard} />
      </Panel>
      <Panel heading="Map" className="bb-display__map">
        <VenueMap pois={snapshot.pois} />
      </Panel>
      <Panel heading="What's happening" className="bb-display__feed">
        <FeedList events={snapshot.feed} serverNow={serverNow} />
      </Panel>
    </div>
  )
}
