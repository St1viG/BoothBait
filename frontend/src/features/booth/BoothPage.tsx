import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiBase } from '../../api/endpoint.ts'
import { createApiClient, createLiveTransport, type LiveStatus } from '../../api/index.ts'
import type { ServerMessage } from '../../types/index.ts'
import { applyDisplayMessage, type DisplayState } from '../display/displayState.ts'
import { browserKioskHost, startKiosk } from '../display/kiosk.ts'
import { mockDisplayTransport, wantsMock } from '../display/mockDisplay.ts'
import { joinUrl } from './boothLink.ts'
import { applyLogMessage, logFromSnapshot, type LogLine } from './boothLog.ts'
import { BoothView } from './BoothView.tsx'
import { needsFreshBoard } from './boothView.ts'
import './booth.css'

/**
 * Clears every player's cooldowns, with no token: the team chose an open button for testing and the
 * demo. The route is the backend's `api.RouteDemoResetCooldowns`; it is not in the contract yet.
 */
const RESET_COOLDOWNS = '/api/demo/reset-cooldowns'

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

  const resetCooldowns = useCallback(async () => {
    // The mock keeps no cooldowns for the screen to clear.
    if (wantsMock(location.search)) return
    const response = await fetch(apiBase() + RESET_COOLDOWNS, { method: 'POST' })
    if (!response.ok) throw new Error(`reset cooldowns: HTTP ${response.status}`)
  }, [])

  useEffect(() => {
    const mock = wantsMock(location.search)
    const api = createApiClient()
    let fetching = false
    let again = false
    let closed = false

    const apply = (message: ServerMessage) =>
      setScreen((current) => {
        const next = applyDisplayMessage(current.state, message, Date.now())
        // The first snapshot fills the log with the feed it carries; later lines come one message at a time.
        const log = current.state === null && next !== null ? logFromSnapshot(next.snapshot) : applyLogMessage(current.log, message, current.state?.snapshot ?? null)
        return { state: next, log }
      })

    // Fetches the snapshot for a change the server does not push one for, one request at a time.
    const refetch = async () => {
      if (fetching) {
        again = true
        return
      }
      fetching = true
      try {
        const data = await api.display()
        if (!closed) apply({ type: 'display.snapshot', at: data.serverTime, data })
      } catch {
        // The next snapshot the server pushes brings the board up to date anyway.
      } finally {
        fetching = false
        if (again && !closed) {
          again = false
          void refetch()
        }
      }
    }

    const connection = live.connect(
      { type: 'hello', role: 'display', token: null },
      {
        onMessage: (message) => {
          apply(message)
          if (!mock && needsFreshBoard(message)) void refetch()
        },
        onStatus: setStatus,
        // The screen has no token, so the server has nothing to refuse.
        onRejected: () => {},
      },
    )
    const wake = () => connection.wake()
    window.addEventListener('online', wake)
    return () => {
      closed = true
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
  return <BoothView onResetCooldowns={resetCooldowns} log={screen.log} snapshot={state.snapshot} serverNow={serverNow} joinUrl={link} offline={status !== 'open'} idle={idle} />
}
