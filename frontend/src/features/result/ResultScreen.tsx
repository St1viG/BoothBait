import { useEffect, useRef } from 'react'
import { ParticleCanvas, type ParticleCanvasHandle } from '../../components/particles/index.ts'
import { Button, Icon, Panel } from '../../components/ui/index.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import '../../lib/app-ui.css'
import { formatClock, formatPoints } from '../../lib/format.ts'
import { BUZZ_DEATH, vibrate } from '../../lib/haptics.ts'
import { playSound } from '../../lib/sound.ts'
import { SoundToggle } from '../../lib/SoundToggle.tsx'
import { selectSpotName, useGame, useGameActions } from '../../store/index.ts'
import { Defeated } from './Defeated.tsx'
import { describeResult } from './describeResult.ts'
import { FlagCaptured } from './FlagCaptured.tsx'
import './result.css'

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
  return (
    <>
      <Panel
        className="result"
        heading={
          <>
            <Icon name={message.icon} /> {message.title}
          </>
        }
      >
        <div className="app__stack">
          {message.lines.map((line) => (
            <p className="app__lead" key={line}>
              {line}
            </p>
          ))}
          <dl className="result__stats">
            <dt>Points</dt>
            <dd className={result.pointsDelta > 0 ? 'app-points--gain' : result.pointsDelta < 0 ? 'app-points--loss' : undefined}>
              {formatPoints(result.pointsDelta)}
            </dd>
            <dt>Your score</dt>
            <dd>{result.score}</dd>
            {cooldown !== null && cooldown > 0 && (
              <>
                <dt>Fight here again in</dt>
                <dd>{formatClock(cooldown)}</dd>
              </>
            )}
          </dl>
          <div className="app-sound-row">
            <SoundToggle />
          </div>
        </div>
        <ParticleCanvas ref={particles} />
      </Panel>
      <Button block onClick={actions.acknowledgeResult}>
        Continue
      </Button>
    </>
  )
}
