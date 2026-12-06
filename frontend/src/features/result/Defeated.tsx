import { useEffect, useState, type Ref } from 'react'
import type { ParticleCanvasHandle } from '../../components/particles/index.ts'
import { Icon } from '../../components/ui/index.ts'
import { logoForBoss } from '../../components/logo/index.ts'
import { bossTitle } from '../../lib/bosses.ts'
import { HEART_PATH } from '../../lib/heart.ts'
import type { FightResult } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { BACKDROP_STILL_URL, BACKDROP_URL, bossAttack, bossSheetUrl, peekSheet } from '../battle/sprites.ts'
import type { ResultMessage } from './describeResult.ts'
import { spoils } from './spoils.ts'
import { OnwardButtons, OutcomePage } from './OutcomePage.tsx'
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

  return (
    <OutcomePage
      tone="defeat"
      backdrop={{ moving: BACKDROP_URL, still: BACKDROP_STILL_URL }}
      kicker="Dungeon failed"
      title={message.title}
      lines={message.lines}
      stamp={logoForBoss(result.bossId)}
      seal={<Icon name="skull" size={26} className="defeated__skull" />}
      below={
        <div className="defeated__hearts" role="img" aria-label="No hearts left">
          {Array.from({ length: 5 }, (_, index) => (
            <svg className="defeated__heart" viewBox="-0.5 -0.5 9 8" shapeRendering="crispEdges" aria-hidden="true" key={index}>
              <path d={HEART_PATH} />
            </svg>
          ))}
        </div>
      }
      ledgerTitle="Toll of battle"
      rows={spoils(result, spot, cooldown)}
      totalLabel="Points lost"
      points={result.pointsDelta}
      actions={<OnwardButtons />}
      particles={particles}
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
