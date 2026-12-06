import { useEffect, useState, type Ref } from 'react'
import type { ParticleCanvasHandle } from '../../components/particles/index.ts'
import { Icon } from '../../components/ui/index.ts'
import { bossTitle } from '../../lib/bosses.ts'
import { HEART_PATH } from '../../lib/heart.ts'
import type { FightResult } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { BACKDROP_STILL_URL, BACKDROP_URL, bossAttack, bossSheetUrl, peekSheet } from '../battle/sprites.ts'
import type { ResultMessage } from './describeResult.ts'
import { OutcomePage } from './OutcomePage.tsx'
import './defeated.css'

/** How often the boss attacks again. Its longest attack takes two seconds, then it stands for a moment. */
const ATTACK_EVERY_MS = 3_500

export interface DefeatedProps {
  result: FightResult
  message: ResultMessage
  spot: string
  /** Time left until the player can fight at this spot again, or null when no cooldown started. */
  cooldown: number | null
  particles: Ref<ParticleCanvasHandle>
}

/** The page of a player the boss killed: the boss that won, the empty hearts, what it cost, and where to go next. */
export function Defeated({ result, message, spot, cooldown, particles }: DefeatedProps) {
  const [attack, setAttack] = useState(1)
  useEffect(() => {
    const timer = setInterval(() => setAttack((nth) => nth + 1), ATTACK_EVERY_MS)
    return () => clearInterval(timer)
  }, [])

  const sheetUrl = bossSheetUrl(result.bossId)
  const [woreDown, wait] = message.lines

  return (
    <OutcomePage
      tone="defeat"
      backdrop={{ moving: BACKDROP_URL, still: BACKDROP_STILL_URL }}
      result={result}
      spot={spot}
      cooldown={cooldown}
      particles={particles}
      pointsLabel="Points lost"
      header={
        <>
          <Icon name="skull" size={44} className="defeated__skull" />
          <p className="outcome__kicker">Dungeon failed</p>
          <h1 className="outcome__title">{message.title}</h1>
          <p className="outcome__line">{woreDown}</p>
          <p className="outcome__note">{wait}</p>
        </>
      }
      below={
        <div className="defeated__hearts" role="img" aria-label="No hearts left">
          {Array.from({ length: 5 }, (_, index) => (
            <svg className="defeated__heart" viewBox="-0.5 -0.5 9 8" shapeRendering="crispEdges" aria-hidden="true" key={index}>
              <path d={HEART_PATH} />
            </svg>
          ))}
        </div>
      }
    >
      <div className="defeated__boss">
        <Sprite
          sheetUrl={sheetUrl}
          animation={bossAttack(peekSheet(sheetUrl), attack)}
          playKey={attack}
          label={`${bossTitle(result.bossId)}, victorious`}
        />
      </div>
    </OutcomePage>
  )
}
