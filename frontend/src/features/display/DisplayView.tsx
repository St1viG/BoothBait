import { Panel } from '../../components/ui/index.ts'
import type { UnixMs } from '../../types'
import { Leaderboard } from '../leaderboard/index.ts'
import { VenueMap } from '../map/index.ts'
import { type DisplayState, leadingQuestion, pickFeaturedRound } from './displayState.ts'
import { FeedList } from './FeedList.tsx'
import { LiveFight } from './LiveFight.tsx'
import { StatusBar } from './StatusBar.tsx'
import './display.css'

export interface DisplayViewProps {
  state: DisplayState
  serverNow: UnixMs
  offline?: boolean
}

/** Everything the venue display shows: status, a live fight, the leaderboard, the map and the feed. */
export function DisplayView({ state, serverNow, offline = false }: DisplayViewProps) {
  const { snapshot } = state
  const round = pickFeaturedRound(state, serverNow)
  const poi = round ? snapshot.pois.find((p) => p.id === round.poiId) : undefined

  return (
    <div className="bb-root bb-display">
      <StatusBar game={snapshot.game} stats={snapshot.stats} serverNow={serverNow} offline={offline} />
      <Panel heading="Live fight" className="bb-display__fight">
        <LiveFight
          round={round}
          bossName={poi?.boss?.name ?? round?.bossId ?? ''}
          placeName={poi?.name ?? ''}
          question={round ? leadingQuestion(state, round.id) : null}
          answers={state.answers}
          serverNow={serverNow}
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
