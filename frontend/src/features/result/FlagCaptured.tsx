import { type Ref, useState } from 'react'
import type { ParticleCanvasHandle } from '../../components/particles/index.ts'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { logoForBoss } from '../../components/logo/index.ts'
import { bossTitle } from '../../lib/bosses.ts'
import type { FightResult } from '../../types/index.ts'
import { bossSheetUrl, VICTORY_BACKDROP_STILL_URL, VICTORY_BACKDROP_URL } from '../battle/sprites.ts'
import { BossDeath } from './BossDeath.tsx'
import type { ResultMessage } from './describeResult.ts'
import { OnwardButtons, OutcomePage } from './OutcomePage.tsx'
import { spoils } from './spoils.ts'
import './captured.css'

export interface FlagCapturedProps {
  result: FightResult
  message: ResultMessage
  spot: string
  /** Time left until the player can fight at this spot again, or null when no cooldown started. */
  cooldown: number | null
  particles: Ref<ParticleCanvasHandle>
}

/** The page of a captured flag: the scroll, the boss falling apart, the spoils, and where to go next. */
export function FlagCaptured({ result, message, spot, cooldown, particles }: FlagCapturedProps) {
  const [replays, setReplays] = useState(0)
  const name = bossTitle(result.bossId)

  return (
    <OutcomePage
      tone="captured"
      backdrop={{ moving: VICTORY_BACKDROP_URL, still: VICTORY_BACKDROP_STILL_URL }}
      kicker="Dungeon cleared"
      title={message.title}
      lines={message.lines}
      stamp={logoForBoss(result.bossId)}
      seal={
        <span className="captured__flag">
          <span className="captured__pole" />
          <span className="captured__cloth" />
        </span>
      }
      tool={
        <button type="button" className="wood-btn wood-plank outcome__replay" aria-label={`Replay the fall of ${name}`} onClick={() => setReplays((count) => count + 1)}>
          <PixelIcon name="replay" size={20} />
        </button>
      }
      ledgerTitle="Spoils of battle"
      rows={spoils(result, spot, cooldown)}
      totalLabel="Total"
      points={result.pointsDelta}
      actions={<OnwardButtons />}
      particles={particles}
    >
      <div className="captured__boss">
        <BossDeath key={replays} sheetUrl={bossSheetUrl(result.bossId)} label={`${name}, defeated`} />
      </div>
    </OutcomePage>
  )
}
