import type { ReactNode, Ref } from 'react'
import { Logo, type LogoKind } from '../../components/logo/index.ts'
import { ParticleCanvas, type ParticleCanvasHandle } from '../../components/particles/index.ts'
import { CountUp } from '../../components/ui/CountUp.tsx'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { REDUCED_MOTION } from '../../hooks/useMediaQuery.ts'
import { useMuted } from '../../hooks/useSound.ts'
import { formatPoints } from '../../lib/format.ts'
import { soundSupported } from '../../lib/sound.ts'
import { navigate } from '../../pages/router.ts'
import { useGameActions } from '../../store/index.ts'
import './outcome.css'

/** One line of the ledger: a name, dots, and a number. */
export interface LedgerRow {
  label: string
  value: ReactNode
}

export interface OutcomePageProps {
  /** Which colours the page takes: the dusk of a capture, the red of a death, or the cave of anything else. */
  tone: 'captured' | 'defeat' | 'plain'
  /** The picture behind the page, and its still frame for players who asked for less motion. */
  backdrop: { moving: string; still: string }
  kicker?: string
  title: string
  /** The lines under the title: the first in bold, the rest smaller. */
  lines: string[]
  /** The seal pinned under the scroll. */
  seal?: ReactNode
  /** The picture in the middle, which takes the height the rest leaves over. */
  children?: ReactNode
  /** A button over the top right of the picture. */
  tool?: ReactNode
  /** The logo stamped on the ledger: the product of the boss that was fought. */
  stamp?: LogoKind | null
  /** Anything between the picture and the ledger. */
  below?: ReactNode
  ledgerTitle: string
  rows: LedgerRow[]
  totalLabel: string
  points: number
  /** The buttons at the bottom. */
  actions: ReactNode
  particles: Ref<ParticleCanvasHandle>
}

/** Turns the game's sound effects on and off, as a plank. */
function SoundPlank() {
  const [muted, toggle] = useMuted()
  if (!soundSupported()) return null
  return (
    <button type="button" className="wood-btn wood-plank outcome__sound" aria-label="Sound effects" aria-pressed={!muted} onClick={toggle}>
      <PixelIcon name={muted ? 'mute' : 'sound'} size={20} />
    </button>
  )
}

/**
 * A whole page for the end of a fight, after the "Flag captured" wood mockup: a scroll with the
 * heading, the boss, a parchment ledger of what the fight was worth, and the ways on.
 */
export function OutcomePage({ tone, backdrop, kicker, title, lines, seal, children, tool, below, stamp, ledgerTitle, rows, totalLabel, points, actions, particles }: OutcomePageProps) {
  const [first, ...rest] = lines
  return (
    <div className="outcome" data-tone={tone}>
      <picture className="outcome__backdrop">
        <source media={REDUCED_MOTION} srcSet={backdrop.still} />
        <img src={backdrop.moving} alt="" />
      </picture>

      <header className="outcome__header">
        <div className="wood-paper wood-scroll outcome__scroll">
          {kicker && <p className="wood-lbl wood-red outcome__kicker">{kicker}</p>}
          <h1 className="wood-hd outcome__title">{title}</h1>
          {first && <p className="outcome__line">{first}</p>}
          {rest.map((line) => (
            <p className="wood-ink2 outcome__note" key={line}>
              {line}
            </p>
          ))}
        </div>
        {seal && (
          <div className="wood-seal outcome__seal" aria-hidden="true">
            {seal}
          </div>
        )}
        <SoundPlank />
      </header>

      <div className="outcome__arena">
        {children}
        {tool}
      </div>

      {below}

      <section className="wood-paper wood-dog outcome__ledger" aria-label={ledgerTitle}>
        <span className="wood-nail" style={{ left: 10, top: 10 }} />
        <span className="wood-nail" style={{ right: 10, top: 10 }} />
        {stamp && <Logo kind={stamp} material="stamp" size={46} tilt={tone === 'defeat' ? 12 : -9} className="outcome__stamp" />}
        <h2 className="wood-hd outcome__ledger-title">{ledgerTitle}</h2>
        <dl className="outcome__rows">
          {rows.map((row) => (
            <div className="outcome__row" key={row.label}>
              <dt>{row.label}</dt>
              <i aria-hidden="true" />
              <dd>{row.value}</dd>
            </div>
          ))}
          <div className="outcome__total">
            <dt className="wood-hd">{totalLabel}</dt>
            <dd className={`wood-hd ${points > 0 ? 'app-points--gain' : points < 0 ? 'app-points--loss' : ''}`}><CountUp value={points} from={0} format={formatPoints} /></dd>
          </div>
        </dl>
      </section>

      <div className="outcome__actions">{actions}</div>

      <ParticleCanvas ref={particles} />
    </div>
  )
}

/** "Leaderboard" and "To the hub": both put the result away on the way. */
export function OnwardButtons() {
  const actions = useGameActions()
  function leaveFor(path: string) {
    navigate(path)
    actions.acknowledgeResult()
  }
  return (
    <>
      <button type="button" className="wood-btn wood-plank outcome__button" onClick={() => leaveFor('/leaderboard')}>
        Leaderboard
      </button>
      <button type="button" className="wood-btn wood-sign outcome__button outcome__button--main" onClick={() => leaveFor('/hub')}>
        To the hub
      </button>
    </>
  )
}
