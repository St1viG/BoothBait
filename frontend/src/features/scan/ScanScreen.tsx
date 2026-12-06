import { Button, Icon, Panel } from '../../components/ui/index.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import '../../lib/app-ui.css'
import { formatClock } from '../../lib/format.ts'
import { ScanButton } from '../../lib/ScanButton.tsx'
import { navigate } from '../../pages/router.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import { describeScan } from './describeScan.ts'

/** Explains a scan that did not start a fight: why, and for how long. */
export function ScanScreen() {
  const actions = useGameActions()
  const result = useGame((state) => state.scan?.result ?? null)
  const message = result ? describeScan(result) : null
  const remaining = useCountdown(message?.countdownTo ?? null, 500)

  if (!message) return null
  return (
    <>
      <Panel
        heading={
          <>
            <Icon name={message.icon} /> {message.title}
          </>
        }
      >
        <div className="app__stack">
          <p className="app__lead">{message.body}</p>
          {message.countdownLabel && remaining !== null && (
            <div role="timer" aria-live="off">
              <p className="app-note">{remaining > 0 ? message.countdownLabel : message.countdownDone}</p>
              {remaining > 0 && <p className="app-countdown">{formatClock(remaining)}</p>}
            </div>
          )}
        </div>
      </Panel>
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
    </>
  )
}
