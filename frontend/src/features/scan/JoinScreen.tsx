import { useEffect, useState } from 'react'
import { describeError } from '../../api/index.ts'
import { Button, Icon } from '../../components/ui/index.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import { useTickSound } from '../../hooks/useSound.ts'
import '../../lib/app-ui.css'
import { bossName } from '../../lib/bosses.ts'
import { formatClock } from '../../lib/format.ts'
import { SoundToggle } from '../../lib/SoundToggle.tsx'
import { selectActiveRound, selectSpotName, useGame, useGameActions } from '../../store/index.ts'
import { warmBattle } from '../battle/preload.ts'
import './scan.css'
import { isOnline } from '../../lib/mode.ts'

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

  // The countdown is the time to fetch the fight: its code, the backdrop and the boss.
  const bossId = round?.bossId
  useEffect(() => {
    if (bossId) warmBattle(bossId)
  }, [bossId])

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
    <div className="scan-room">
      <div className="wood-board scan-room__backdrop" aria-hidden="true" />
      <section className="wood-paper wood-dog scan-card" aria-labelledby="join-heading">
        <span className="wood-nail" style={{ left: 10, top: 10 }} />
        <span className="wood-nail" style={{ right: 10, top: 10 }} />
        <h2 className="wood-hd scan-card__title" id="join-heading">
          {bossName(round.bossId)}
          <span className="scan-card__place">at {spot}</span>
        </h2>
        <p className="wood-lbl wood-red scan-card__label" id="join-label">
          {remaining === 0 ? 'Starting…' : 'The fight starts in'}
        </p>
        <p className="scan-card__clock" role="timer" aria-labelledby="join-label">
          {remaining === null ? '' : formatClock(remaining)}
        </p>
        <p className="scan-card__text">
          {alone
            ? `Anyone who ${isOnline() ? 'taps this spot' : 'scans this code'} before the timer ends joins you. If nobody does, you fight alone.`
            : 'It is a group fight: everyone fights their own boss, and the first to kill it wins.'}
        </p>
        <div className="app-sound-row">
          <SoundToggle className="scan-room__sound" />
        </div>
      </section>

      <section className="wood-paper wood-scroll scan-roster" aria-labelledby="join-fighters">
        <h2 className="wood-hd" id="join-fighters">
          In this round ({round.fighters.length}/{round.maxFighters})
        </h2>
        <ul aria-live="polite">
          {round.fighters.map((fighter) => (
            <li key={fighter.playerId} data-me={fighter.playerId === me}>
              <span>{fighter.username}</span>
              {fighter.playerId === me && <span className="wood-stamp wood-green scan-roster__you">you</span>}
            </li>
          ))}
        </ul>
      </section>

      {error && (
        <p className="app__error" role="alert">
          {error}
        </p>
      )}
      <Button variant="secondary" block disabled={leaving} onClick={() => void leave()}>
        <Icon name="leave" /> Leave
      </Button>
    </div>
  )
}
