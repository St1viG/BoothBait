import { useEffect, useMemo, useState } from 'react'
import { createLiveTransport, type LiveStatus } from '../../api/index.ts'
import { applyDisplayMessage, type DisplayState } from '../display/displayState.ts'
import { browserKioskHost, startKiosk } from '../display/kiosk.ts'
import { mockDisplayTransport, wantsMock } from '../display/mockDisplay.ts'
import { joinUrl } from './boothLink.ts'
import { applyLogMessage, logFromSnapshot, type LogLine } from './boothLog.ts'
import { BoothView } from './BoothView.tsx'
import './booth.css'

/** The time on the server, ticking four times a second. The same as the display's. */
function useServerNow(clockOffsetMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  return now + clockOffsetMs
}

/**
 * The booth's big screen, at /booth. Like the venue display it needs no token and only listens:
 * it reads the display's snapshots for the map and the leaderboard, and the live answers for the battle log.
 * Add ?mock=1 to watch it without the backend, and ?url=<address> to choose what the QR code opens.
 */
export function BoothPage() {
  const live = useMemo(() => (wantsMock(location.search) ? mockDisplayTransport() : createLiveTransport()), [])
  const link = useMemo(() => joinUrl(location.search, location.origin), [])
  const [screen, setScreen] = useState<{ state: DisplayState | null; log: LogLine[] }>({ state: null, log: [] })
  const state = screen.state
  const [status, setStatus] = useState<LiveStatus>('connecting')
  const serverNow = useServerNow(state?.clockOffsetMs ?? 0)
  const [idle, setIdle] = useState(false)

  useEffect(() => startKiosk(browserKioskHost(), setIdle), [])

  useEffect(() => {
    const connection = live.connect(
      { type: 'hello', role: 'display', token: null },
      {
        onMessage: (message) =>
          setScreen((current) => {
            const next = applyDisplayMessage(current.state, message, Date.now())
            // The first snapshot fills the log with the feed it carries; later lines come one message at a time.
            const log = current.state === null && next !== null ? logFromSnapshot(next.snapshot) : applyLogMessage(current.log, message, current.state?.snapshot ?? null)
            return { state: next, log }
          }),
        onStatus: setStatus,
        // The screen has no token, so the server has nothing to refuse.
        onRejected: () => {},
      },
    )
    const wake = () => connection.wake()
    window.addEventListener('online', wake)
    return () => {
      window.removeEventListener('online', wake)
      connection.close()
    }
  }, [live])

  if (!state) {
    return (
      <div className="wood-board booth booth--wait">
        <p className="wood-plank booth__wait" role="status">
          {status === 'reconnecting' ? 'Connection lost, reconnecting…' : 'Connecting…'}
        </p>
      </div>
    )
  }
  return <BoothView log={screen.log} snapshot={state.snapshot} serverNow={serverNow} joinUrl={link} offline={status !== 'open'} idle={idle} />
}
