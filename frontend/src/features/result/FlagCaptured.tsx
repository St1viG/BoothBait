import type { Ref } from 'react'
import { ParticleCanvas, type ParticleCanvasHandle } from '../../components/particles/index.ts'
import { REDUCED_MOTION } from '../../hooks/useMediaQuery.ts'
import { bossTitle } from '../../lib/bosses.ts'
import { formatClock, formatFightTime, formatPoints } from '../../lib/format.ts'
import { SoundToggle } from '../../lib/SoundToggle.tsx'
import { navigate } from '../../pages/router.ts'
import { useGameActions } from '../../store/index.ts'
import type { FightResult } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { bossSheetUrl, VICTORY_BACKDROP_STILL_URL, VICTORY_BACKDROP_URL } from '../battle/sprites.ts'
import type { ResultMessage } from './describeResult.ts'
import './captured.css'

export interface FlagCapturedProps {
  result: FightResult
  message: ResultMessage
  spot: string
  /** Time left until the player can fight at this spot again, or null when no cooldown started. */
  cooldown: number | null
  particles: Ref<ParticleCanvasHandle>
}

/** The page of a captured flag: the new flag, the fallen boss, what the fight was worth, and where to go next. */
export function FlagCaptured({ result, message, spot, cooldown, particles }: FlagCapturedProps) {
  const actions = useGameActions()
  const [fallen, flag] = message.lines

  function leaveFor(path: string) {
    navigate(path)
    actions.acknowledgeResult()
  }

  return (
    <div className="captured">
      <picture className="captured__backdrop">
        <source media={REDUCED_MOTION} srcSet={VICTORY_BACKDROP_STILL_URL} />
        <img src={VICTORY_BACKDROP_URL} alt="" />
      </picture>

      <div className="captured__sound">
        <SoundToggle />
      </div>

      <header className="captured__header">
        <div className="captured__flag" aria-hidden="true">
          <div className="captured__pole" />
          <div className="captured__cloth" />
        </div>
        <p className="captured__kicker">Dungeon cleared</p>
        <h1 className="captured__title">{message.title}</h1>
        <p className="captured__fallen">{fallen}</p>
        <p className="captured__holder">{flag}</p>
      </header>

      <div className="captured__arena">
        <div className="captured__boss">
          <Sprite sheetUrl={bossSheetUrl(result.bossId)} animation="idle" label={`${bossTitle(result.bossId)}, defeated`} />
        </div>
      </div>

      <dl className="captured__stats">
        <div>
          <dt>Spot</dt>
          <dd>{spot}</dd>
        </div>
        {result.timeMs !== null && (
          <div>
            <dt>Your fight time</dt>
            <dd>{formatFightTime(result.timeMs)}</dd>
          </div>
        )}
        {result.holderTimeMs !== null && (
          <div>
            <dt>Time to beat was</dt>
            <dd>{formatFightTime(result.holderTimeMs)}</dd>
          </div>
        )}
        <div>
          <dt>Your score</dt>
          <dd>{result.score}</dd>
        </div>
        {cooldown !== null && cooldown > 0 && (
          <div>
            <dt>Fight here again in</dt>
            <dd>{formatClock(cooldown)}</dd>
          </div>
        )}
        <div className="captured__points">
          <dt>Points won</dt>
          <dd>{formatPoints(result.pointsDelta)}</dd>
        </div>
      </dl>

      <div className="captured__actions">
        <button type="button" className="captured__button" onClick={() => leaveFor('/leaderboard')}>
          Leaderboard
        </button>
        <button type="button" className="captured__button captured__button--hub" onClick={() => leaveFor('/map')}>
          To the hub
        </button>
      </div>

      <ParticleCanvas ref={particles} />
    </div>
  )
}
