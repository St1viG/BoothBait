import { useEffect, useRef, useState } from 'react'
import { Button, Panel } from '../components/ui/index.ts'
import { describeScanError } from '../features/scan/index.ts'
import { ScanButton } from '../lib/ScanButton.tsx'
import { useGameActions } from '../store/index.ts'
import { navigate } from './router.ts'

/**
 * The page a scanned QR link opens (`/scan?code=...`). It sends the code to the
 * server once, then leaves for the home path, where the screen follows the answer.
 */
export function ScanEntry({ code }: { code: string | null }) {
  const actions = useGameActions()
  const [error, setError] = useState<string | null>(code ? null : 'This link has no code. Scan the QR code again.')
  const handled = useRef<string | null>(null)

  useEffect(() => {
    // The effect runs twice in development, and a code must be sent once.
    if (!code || handled.current === code) return
    handled.current = code
    // A new scan means the player has moved on from the last fight's result. This has to
    // come first: acknowledging also clears the scan that led to that fight.
    actions.acknowledgeResult()
    actions.scan(code).then(
      () => navigate('/', { replace: true }),
      (failure: unknown) => setError(describeScanError(failure)),
    )
  }, [code, actions])

  if (!error) {
    return (
      <Panel heading="Checking the code">
        <p className="app__lead">One moment…</p>
      </Panel>
    )
  }
  return (
    <Panel heading="Could not use this code">
      <div className="app__stack">
        <p className="app__error" role="alert">
          {error}
        </p>
        <ScanButton />
        <Button variant="secondary" block onClick={() => navigate('/', { replace: true })}>
          Back
        </Button>
      </div>
    </Panel>
  )
}
