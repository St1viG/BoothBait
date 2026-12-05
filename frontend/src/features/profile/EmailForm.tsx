import { type FormEvent, useState } from 'react'
import { describeError } from '../../api/index.ts'
import { Button } from '../../components/ui/index.ts'
import '../../lib/app-ui.css'
import { useGameActions } from '../../store/index.ts'
import { checkEmail } from './email.ts'

/** Email and consent. Registering the email is what lets the organizers reach a prize winner. */
export function EmailForm({ onSaved }: { onSaved?: () => void }) {
  const actions = useGameActions()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const checked = checkEmail(email, consent)
    if (!checked.ok) {
      setError(checked.message)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await actions.submitEmail(checked.email, consent)
      onSaved?.()
    } catch (failure) {
      setError(describeError(failure))
      setBusy(false)
    }
  }

  return (
    <form className="app__stack" onSubmit={submit} noValidate>
      <div className="app-field">
        <label className="app-field__label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          className="app-input"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={error !== null}
          disabled={busy}
        />
      </div>
      <label className="app-check">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} disabled={busy} />
        <span>I agree that BoothBait stores my email address so the organizers can contact me about the game and prizes.</span>
      </label>
      {error && (
        <p className="app__error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" block disabled={busy}>
        {busy ? 'Saving…' : 'Save my email'}
      </Button>
    </form>
  )
}
