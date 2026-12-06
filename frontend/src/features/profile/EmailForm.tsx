import { type FormEvent, useRef, useState } from 'react'
import { describeError, isApiError } from '../../api/index.ts'
import { Button } from '../../components/ui/index.ts'
import '../../lib/app-ui.css'
import { useGameActions } from '../../store/index.ts'
import { checkEmail, type EmailField } from '../../lib/email.ts'

/** Email and consent. Registering the email is what lets the organizers reach a prize winner. */
export function EmailForm({ onSaved }: { onSaved?: () => void }) {
  const actions = useGameActions()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<{ message: string; field: EmailField | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const emailInput = useRef<HTMLInputElement>(null)
  const consentInput = useRef<HTMLInputElement>(null)

  // A message that is not about one field is read with the form, not tied to a field.
  function fail(message: string, field: EmailField | null) {
    setError({ message, field })
    // Keyboard and screen reader users land on what needs fixing.
    ;(field === 'consent' ? consentInput : emailInput).current?.focus()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const checked = checkEmail(email, consent)
    if (!checked.ok) {
      fail(checked.message, checked.field)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await actions.submitEmail(checked.email, consent)
      onSaved?.()
    } catch (failure) {
      fail(
        describeError(failure),
        isApiError(failure, 'invalid_email') ? 'email' : isApiError(failure, 'consent_required') ? 'consent' : null,
      )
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
          ref={emailInput}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={error?.field === 'email'}
          aria-describedby={error?.field === 'email' ? 'email-error' : undefined}
          // Read-only rather than disabled: a disabled field drops focus and closes the phone's keyboard.
          readOnly={busy}
        />
      </div>
      <label className="app-check">
        <input
          type="checkbox"
          ref={consentInput}
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          aria-invalid={error?.field === 'consent'}
          aria-describedby={error?.field === 'consent' ? 'email-error' : undefined}
          disabled={busy}
        />
        <span>I agree that BoothBait stores my email address so the organizers can contact me about the game and prizes.</span>
      </label>
      {error && (
        <p className="app__error" id="email-error" role="alert">
          {error.message}
        </p>
      )}
      <Button type="submit" block disabled={busy}>
        {busy ? 'Saving…' : 'Save my email'}
      </Button>
    </form>
  )
}
