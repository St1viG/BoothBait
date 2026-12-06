import type { ReactNode, Ref } from 'react'
import { ParticleCanvas, type ParticleCanvasHandle } from '../../components/particles/index.ts'
import { REDUCED_MOTION } from '../../hooks/useMediaQuery.ts'
import { formatClock, formatPoints } from '../../lib/format.ts'
import { SoundToggle } from '../../lib/SoundToggle.tsx'
import { navigate } from '../../pages/router.ts'
import { useGameActions } from '../../store/index.ts'
import type { FightResult } from '../../types/index.ts'
import './outcome.css'

export interface OutcomePageProps {
  /** Which colours the page takes. */
  tone: 'captured' | 'defeat'
  /** The picture behind the page, and its still frame for players who asked for less motion. */
  backdrop: { moving: string; still: string }
  /** The heading and what stands around it. */
  header: ReactNode
  /** The picture in the middle, which takes the height the rest leaves over. */
  children: ReactNode
  /** Anything between the picture and the numbers. */
  below?: ReactNode
  result: FightResult
  spot: string
  /** Time left until the player can fight at this spot again, or null when no cooldown started. */
  cooldown: number | null
  /** Rows between the spot and the score, each a `div` with a `dt` and a `dd`. */
  facts?: ReactNode
  pointsLabel: string
  particles: Ref<ParticleCanvasHandle>
}

/** A whole page for the end of a fight: the heading, the boss, what the fight was worth, and where to go next. */
export function OutcomePage({ tone, backdrop, header, children, below, result, spot, cooldown, facts, pointsLabel, particles }: OutcomePageProps) {
  const actions = useGameActions()

  function leaveFor(path: string) {
    navigate(path)
    actions.acknowledgeResult()
  }

  return (
    <div className="outcome" data-tone={tone}>
      <picture className="outcome__backdrop">
        <source media={REDUCED_MOTION} srcSet={backdrop.still} />
        <img src={backdrop.moving} alt="" />
      </picture>

      <div className="outcome__sound">
        <SoundToggle />
      </div>

      <header className="outcome__header">{header}</header>

      <div className="outcome__arena">{children}</div>

      {below}

      <dl className="outcome__stats">
        <div>
          <dt>Spot</dt>
          <dd>{spot}</dd>
        </div>
        {facts}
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
        <div className="outcome__points">
          <dt>{pointsLabel}</dt>
          <dd>{formatPoints(result.pointsDelta)}</dd>
        </div>
      </dl>

      <div className="outcome__actions">
        <button type="button" className="outcome__button" onClick={() => leaveFor('/leaderboard')}>
          Leaderboard
        </button>
        <button type="button" className="outcome__button outcome__button--hub" onClick={() => leaveFor('/map')}>
          To the hub
        </button>
      </div>

      <ParticleCanvas ref={particles} />
    </div>
  )
}
