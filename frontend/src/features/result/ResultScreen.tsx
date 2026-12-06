import { useEffect, useRef } from 'react'
import type { ParticleCanvasHandle } from '../../components/particles/index.ts'
import { Icon } from '../../components/ui/index.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import '../../lib/app-ui.css'
import { BUZZ_DEATH, vibrate } from '../../lib/haptics.ts'
import { playSound } from '../../lib/sound.ts'
import { selectSpotName, useGame, useGameActions } from '../../store/index.ts'
import { BACKDROP_STILL_URL, BACKDROP_URL } from '../battle/sprites.ts'
import { Defeated } from './Defeated.tsx'
import { describeResult } from './describeResult.ts'
import { FlagCaptured } from './FlagCaptured.tsx'
import { spoils } from './spoils.ts'
import { OutcomePage } from './OutcomePage.tsx'

/** How the fight ended, what it did to the score, and when the player can fight here again. */
export function ResultScreen() {
  const actions = useGameActions()
  const result = useGame((state) => state.result)
  const spot = useGame((state) => selectSpotName(state, state.result?.poiId))
  const cooldown = useCountdown(result?.cooldownEndsAt ?? null, 500)
  const particles = useRef<ParticleCanvasHandle>(null)
  const message = result ? describeResult(result, spot) : null
  const effect = message?.effect ?? null

  useEffect(() => {
    if (!effect) return
    // The particle textures load in the background; the first burst waits for them.
    const timer = setTimeout(() => particles.current?.burst(effect), 400)
    return () => clearTimeout(timer)
  }, [effect])

  // The sound and the buzz come at once; only the particles wait for their textures.
  const tone = message?.tone ?? null
  const roundId = result?.roundId
  useEffect(() => {
    if (roundId === undefined) return
    if (effect === 'death') {
      playSound('death')
      vibrate(BUZZ_DEATH)
    } else if (tone === 'win') {
      playSound('victory')
    }
  }, [roundId, effect, tone])

  if (!result || !message) return null
  // A captured flag has a page of its own.
  if (result.capture === 'captured') {
    return <FlagCaptured result={result} message={message} spot={spot} cooldown={cooldown} particles={particles} />
  }
  // So has a player the boss killed.
  if (result.outcome === 'died') {
    return <Defeated result={result} message={message} spot={spot} cooldown={cooldown} particles={particles} />
  }
  // Anything else: the same wood page in the cave, with "Continue" back to where the player was.
  return (
    <OutcomePage
      tone="plain"
      backdrop={{ moving: BACKDROP_URL, still: BACKDROP_STILL_URL }}
      title={message.title}
      lines={message.lines}
      seal={<Icon name={message.icon} size={26} />}
      ledgerTitle="After the fight"
      rows={spoils(result, spot, cooldown).filter((row) => row.label !== 'Your fight time' && row.label !== 'Time to beat was')}
      totalLabel="Points"
      points={result.pointsDelta}
      actions={
        <button type="button" className="wood-btn wood-sign outcome__button outcome__button--main outcome__button--wide" onClick={actions.acknowledgeResult}>
          Continue
        </button>
      }
      particles={particles}
    />
  )
}
