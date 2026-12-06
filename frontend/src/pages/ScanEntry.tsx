import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/ui/index.ts'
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

  // The wood note of the scan's answers (`features/scan/scan.css`).
  return (
    <div className="scan-room">
      <div className="wood-board scan-room__backdrop" aria-hidden="true" />
      <section className="wood-paper wood-dog scan-card" aria-labelledby="scan-entry-heading">
        <span className="wood-tack" style={{ left: '50%', top: 6, marginLeft: -7 }} />
        <h2 className="wood-hd scan-card__title" id="scan-entry-heading">
          {error ? 'Could not use this code' : 'Checking the code'}
        </h2>
        {error ? (
          <p className="scan-card__text" role="alert">
            {error}
          </p>
        ) : (
          <p className="scan-card__text">One moment…</p>
        )}
      </section>
      {error && (
        <>
          <ScanButton />
          <Button variant="secondary" block onClick={() => navigate('/', { replace: true })}>
            Back
          </Button>
        </>
      )}
    </div>
  )
}
