import { Button } from '../../components/ui/index.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import '../../lib/app-ui.css'
import { formatClock } from '../../lib/format.ts'
import { ScanButton } from '../../lib/ScanButton.tsx'
import { navigate } from '../../pages/router.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import { describeScan } from './describeScan.ts'
import './scan.css'

/** Explains a scan that did not start a fight: why, and for how long. */
export function ScanScreen() {
  const actions = useGameActions()
  const result = useGame((state) => state.scan?.result ?? null)
  const message = result ? describeScan(result) : null
  const remaining = useCountdown(message?.countdownTo ?? null, 500)

  if (!message) return null
  return (
    <div className="scan-room">
      <div className="wood-board scan-room__backdrop" aria-hidden="true" />
      <section className="wood-paper wood-dog scan-card" aria-labelledby="scan-heading">
        <span className="wood-tack" style={{ left: '50%', top: 6, marginLeft: -7 }} />
        <h2 className="wood-hd scan-card__title" id="scan-heading">
          {message.title}
        </h2>
        <p className="scan-card__text">{message.body}</p>
        {message.countdownLabel && remaining !== null && (
          <div role="timer" aria-live="off">
            <p className="wood-lbl wood-red scan-card__label">{remaining > 0 ? message.countdownLabel : message.countdownDone}</p>
            {remaining > 0 && <p className="scan-card__clock">{formatClock(remaining)}</p>}
          </div>
        )}
      </section>
      {result?.outcome === 'go_to_booth' && (
        <Button
          block
          onClick={() => {
            actions.dismissScan()
            navigate('/register')
          }}
        >
          Register
        </Button>
      )}
      <ScanButton />
      <Button variant="secondary" block onClick={actions.dismissScan}>
        OK
      </Button>
    </div>
  )
}
