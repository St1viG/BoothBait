import { useEffect, useState } from 'react'
import { describeError } from '../../api/index.ts'
import { Button, Icon, Panel } from '../../components/ui/index.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import { useTickSound } from '../../hooks/useSound.ts'
import '../../lib/app-ui.css'
import { bossName, playerColor } from '../../lib/bosses.ts'
import { formatClock } from '../../lib/format.ts'
import { SoundToggle } from '../../lib/SoundToggle.tsx'
import { selectActiveRound, selectSpotName, useGame, useGameActions } from '../../store/index.ts'
import { warmBattle } from '../battle/preload.ts'

/** The join window: a countdown while others can still scan, and who is in the round so far. */
export function JoinScreen() {
  const actions = useGameActions()
  const round = useGame(selectActiveRound)
  const me = useGame((state) => state.profile?.id)
  const spot = useGame((state) => selectSpotName(state, round?.poiId))
  const remaining = useCountdown(round?.startsAt ?? null, 200)
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A tick a second for the last five seconds before the fight starts. The countdown says the same.
  useTickSound(remaining === null ? null : Math.ceil(remaining / 1000), 5, true, round?.id ?? 0)

  // The countdown is the time to fetch the fight: its code, the boss and the player sprites.
  const bossId = round?.bossId
  const myIndex = round ? Math.max(0, round.fighters.findIndex((fighter) => fighter.playerId === me)) : 0
  useEffect(() => {
    if (bossId) warmBattle(bossId, playerColor(myIndex))
  }, [bossId, myIndex])

  if (!round) return null

  async function leave() {
    setLeaving(true)
    setError(null)
    try {
      await actions.leave()
    } catch (failure) {
      setError(describeError(failure))
      setLeaving(false)
    }
  }

  const alone = round.fighters.length === 1
  return (
    <>
      <Panel
        heading={
          <>
            <Icon name="sword" /> {bossName(round.bossId)}
            {` at ${spot}`}
          </>
        }
      >
        <div className="app__stack">
          <p className="app-note" id="join-label">
            {remaining === 0 ? 'Starting…' : 'The fight starts in'}
          </p>
          <p className="app-countdown" role="timer" aria-labelledby="join-label">
            {remaining === null ? '' : formatClock(remaining)}
          </p>
          <p className="app__lead">
            {alone
              ? 'Anyone who scans this code before the timer ends joins you. If nobody does, you fight alone.'
              : 'It is a group fight: everyone fights their own boss, and the first to kill it wins.'}
          </p>
          <div className="app-sound-row">
            <SoundToggle />
          </div>
        </div>
      </Panel>

      <Panel
        heading={
          <>
            <Icon name="players" /> In this round ({round.fighters.length}/{round.maxFighters})
          </>
        }
      >
        <ul className="app-list" aria-live="polite">
          {round.fighters.map((fighter) => (
            <li key={fighter.playerId}>
              <span>{fighter.username}</span>
              {fighter.playerId === me && <span className="app-tag">you</span>}
            </li>
          ))}
        </ul>
      </Panel>

      {error && (
        <p className="app__error" role="alert">
          {error}
        </p>
      )}
      <Button variant="secondary" block disabled={leaving} onClick={() => void leave()}>
        <Icon name="leave" /> Leave
      </Button>
    </>
  )
}
