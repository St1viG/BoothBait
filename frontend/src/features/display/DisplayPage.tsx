import { useEffect, useMemo, useState } from 'react'
import { createLiveTransport, type LiveStatus } from '../../api/index.ts'
import { applyDisplayMessage, type DisplayState } from './displayState.ts'
import { DisplayView } from './DisplayView.tsx'
import { browserKioskHost, startKiosk } from './kiosk.ts'
import { mockDisplayTransport, wantsMock } from './mockDisplay.ts'
import './display.css'

function useServerNow(clockOffsetMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  return now + clockOffsetMs
}

/**
 * The venue display, at /display. It needs no token and only listens.
 * Add ?mock=1 to watch simulated fights without the backend.
 */
export function DisplayPage() {
  const live = useMemo(() => (wantsMock(location.search) ? mockDisplayTransport() : createLiveTransport()), [])
  const [state, setState] = useState<DisplayState | null>(null)
  const [status, setStatus] = useState<LiveStatus>('connecting')
  const serverNow = useServerNow(state?.clockOffsetMs ?? 0)
  const [idle, setIdle] = useState(false)

  useEffect(() => startKiosk(browserKioskHost(), setIdle), [])
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1920 : window.innerWidth))
  useEffect(() => {
    const resized = () => setWidth(window.innerWidth)
    window.addEventListener('resize', resized)
    return () => window.removeEventListener('resize', resized)
  }, [])

  useEffect(() => {
    const connection = live.connect(
      { type: 'hello', role: 'display', token: null },
      {
        onMessage: (message) => setState((current) => applyDisplayMessage(current, message, Date.now())),
        onStatus: setStatus,
        // The display has no token, so the server has nothing to refuse.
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
      <div className="bb-root bb-display bb-display--center">
        <p>{status === 'reconnecting' ? 'Connection lost, reconnecting…' : 'Connecting…'}</p>
      </div>
    )
  }
  return <DisplayView state={state} serverNow={serverNow} offline={status !== 'open'} idle={idle} viewportWidth={width} />
}
