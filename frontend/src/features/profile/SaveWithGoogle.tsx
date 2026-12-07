import { useState } from 'react'
import { describeError, isApiError } from '../../api/index.ts'
import { Button } from '../../components/ui/index.ts'
import { GoogleButton } from '../../lib/google/GoogleButton.tsx'
import { useGameActions } from '../../store/index.ts'

/**
 * Saves the player's account with Google, in the online demo. A Google account that already saves
 * another player is offered as a sign-in instead, which brings that player to this device.
 */
export function SaveWithGoogle({ onSaved }: { onSaved?: () => void }) {
  const actions = useGameActions()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [taken, setTaken] = useState<string | null>(null)

  async function save(credential: string) {
    setBusy(true)
    setError(null)
    setTaken(null)
    try {
      await actions.saveWithGoogle(credential)
      onSaved?.()
    } catch (failure) {
      if (isApiError(failure, 'google_taken')) setTaken(credential)
      else setError(describeError(failure))
    } finally {
      setBusy(false)
    }
  }

  async function switchToSaved(credential: string) {
    setBusy(true)
    setError(null)
    try {
      await actions.signInWithGoogle(credential)
      setTaken(null)
      onSaved?.()
    } catch (failure) {
      setError(describeError(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app__stack">
      <GoogleButton text="continue_with" onCredential={(credential) => void save(credential)} disabled={busy} />
      {taken && (
        <div className="app__stack" role="alert">
          <p>This Google account already has a saved player. Sign in as that player on this device instead? This guest's progress stays behind.</p>
          <Button variant="secondary" block disabled={busy} onClick={() => void switchToSaved(taken)}>
            Sign in as the saved player
          </Button>
        </div>
      )}
      {error && (
        <p className="app__error" role="alert">
          {error}
        </p>
      )}
      <p className="app-field__hint">
        We keep only your Google account’s id, never your email or name. <a href="/privacy.html">Privacy</a>
      </p>
    </div>
  )
}
