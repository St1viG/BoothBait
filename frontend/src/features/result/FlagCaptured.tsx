import type { Ref } from 'react'
import type { ParticleCanvasHandle } from '../../components/particles/index.ts'
import { bossTitle } from '../../lib/bosses.ts'
import { formatFightTime } from '../../lib/format.ts'
import type { FightResult } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { bossSheetUrl, VICTORY_BACKDROP_STILL_URL, VICTORY_BACKDROP_URL } from '../battle/sprites.ts'
import type { ResultMessage } from './describeResult.ts'
import { OutcomePage } from './OutcomePage.tsx'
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
  const [fallen, flag] = message.lines

  return (
    <OutcomePage
      tone="captured"
      backdrop={{ moving: VICTORY_BACKDROP_URL, still: VICTORY_BACKDROP_STILL_URL }}
      result={result}
      spot={spot}
      cooldown={cooldown}
      particles={particles}
      pointsLabel="Points won"
      header={
        <>
          <div className="captured__flag" aria-hidden="true">
            <div className="captured__pole" />
            <div className="captured__cloth" />
          </div>
          <p className="outcome__kicker">Dungeon cleared</p>
          <h1 className="outcome__title">{message.title}</h1>
          <p className="outcome__line">{fallen}</p>
          <p className="outcome__note">{flag}</p>
        </>
      }
      facts={
        <>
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
        </>
      }
    >
      <div className="captured__boss">
        <Sprite sheetUrl={bossSheetUrl(result.bossId)} animation="idle" label={`${bossTitle(result.bossId)}, defeated`} />
      </div>
    </OutcomePage>
  )
}
