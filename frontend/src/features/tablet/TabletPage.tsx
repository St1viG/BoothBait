import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { type ApiClient, createApiClient, createLiveTransport, type LiveStatus, type LiveTransport } from '../../api/index.ts'
import { Button, Panel } from '../../components/ui/index.ts'
import { mockTransport, parseMockScenario } from './mockTablet.ts'
import { clearTabletToken, loadTabletToken, pairingErrorText, saveTabletToken } from './tabletSession.ts'
import { type TabletState, applyTabletMessage } from './tabletState.ts'
import { TabletView } from './TabletView.tsx'
import './tablet.css'

/**
 * The page a POI tablet runs all day, at /tablet: pairing first, then the live view.
 * Add ?mock=1 (or ?mock=paused and so on, see mockTablet.ts) to run without the backend.
 */
export function TabletPage() {
  const mockScenario = useMemo(() => parseMockScenario(location.search), [])
  const [token, setToken] = useState(() => (mockScenario ? 'mock' : loadTabletToken()))
  const api = useMemo(() => createApiClient({ getToken: loadTabletToken }), [])
  const live = useMemo(() => (mockScenario ? mockTransport(mockScenario) : createLiveTransport()), [mockScenario])
  const onRejected = useCallback(() => {
    clearTabletToken()
    setToken(null)
  }, [])

  if (!token) {
    return (
      <PairForm
        api={api}
        onPaired={(newToken) => {
          saveTabletToken(newToken)
          setToken(newToken)
        }}
      />
    )
  }
  return <LiveTablet live={live} token={token} onRejected={onRejected} />
}

function useServerNow(clockOffsetMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  return now + clockOffsetMs
}

interface LiveTabletProps {
  live: LiveTransport
  token: string
  onRejected: () => void
}

function LiveTablet({ live, token, onRejected }: LiveTabletProps) {
  const [state, setState] = useState<TabletState | null>(null)
  const [status, setStatus] = useState<LiveStatus>('connecting')
  const serverNow = useServerNow(state?.clockOffsetMs ?? 0)

  useEffect(() => {
    const connection = live.connect(
      { type: 'hello', role: 'tablet', token },
      {
        onMessage: (message) => setState((current) => applyTabletMessage(current, message, Date.now())),
        onStatus: setStatus,
        onRejected,
      },
    )
    // A tablet sleeps rarely, but a dropped Wi-Fi can leave a dead socket behind.
    const wake = () => connection.wake()
    window.addEventListener('online', wake)
    return () => {
      window.removeEventListener('online', wake)
      connection.close()
    }
  }, [live, token, onRejected])

  if (!state) {
    return (
      <div className="bb-root bb-tablet bb-tablet--center">
        <p>{status === 'reconnecting' ? 'Connection lost, reconnecting…' : 'Connecting…'}</p>
      </div>
    )
  }

  return (
    <>
      <TabletView snapshot={state.snapshot} serverNow={serverNow} />
      {status !== 'open' && <p className="bb-tablet__offline">Connection lost, reconnecting…</p>}
    </>
  )
}

function PairForm({ api, onPaired }: { api: ApiClient; onPaired: (token: string) => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { token } = await api.pair({ pairingCode: code.trim() })
      onPaired(token)
    } catch (e) {
      setError(pairingErrorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bb-root bb-tablet bb-tablet--center">
      <Panel heading="Pair this tablet" className="bb-tablet__pair">
        <form onSubmit={submit}>
          <label htmlFor="pairing-code">Pairing code from the admin panel</label>
          <input
            id="pairing-code"
            className="bb-tablet__input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            required
          />
          {error && (
            <p className="bb-tablet__error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" block disabled={busy || code.trim() === ''}>
            {busy ? 'Pairing…' : 'Pair'}
          </Button>
        </form>
      </Panel>
    </div>
  )
}
