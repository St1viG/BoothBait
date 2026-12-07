import { type FormEvent, useState } from 'react'
import { describeError, isApiError } from '../../api/index.ts'
import { Button, Icon, Panel } from '../../components/ui/index.ts'
import '../../lib/app-ui.css'
import { checkEmail } from '../../lib/email.ts'
import { navigate } from '../../pages/router.ts'
import { useGameActions } from '../../store/index.ts'
import { checkUsername, MAX_USERNAME_LENGTH } from './username.ts'
import { isOnline } from '../../lib/mode.ts'
import { googleEnabled } from '../../lib/google/google.ts'
import { GoogleButton } from '../../lib/google/GoogleButton.tsx'

type Field = 'username' | 'email' | 'consent'

/** The field a refusal of the server is about, if it is about one. */
function fieldOf(failure: unknown): Field | null {
  if (isApiError(failure, 'invalid_username') || isApiError(failure, 'username_taken')) return 'username'
  if (isApiError(failure, 'invalid_email')) return 'email'
  return isApiError(failure, 'consent_required') ? 'consent' : null
}

/**
 * Where a new player creates an account, with a name and an email. It starts no fight:
 * from here they go to the hub and scan a boss. In the online demo the name is all it asks.
 */
export function RegisterScreen() {
  const online = isOnline()
  const actions = useGameActions()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<{ message: string; field: Field | null } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    // Keyboard and screen reader users land on what needs fixing.
    const fail = (message: string, field: Field | null) => {
      setError({ message, field })
      if (field) form.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus()
    }
    const username = checkUsername(name)
    if (!username.ok) return fail(username.message, 'username')
    const address = online ? ({ ok: true, email: '' } as const) : checkEmail(email, consent)
    if (!address.ok) return fail(address.message, address.field)
    setBusy(true)
    setError(null)
    try {
      await actions.register(username.username, address.email, online ? false : consent)
      navigate('/hub', { replace: true })
    } catch (failure) {
      fail(describeError(failure), fieldOf(failure))
      setBusy(false)
    }
  }

  /** Marks the field the message is about, and ties the message to it. */
  const marks = (field: Field, hint?: string) => ({
    'aria-invalid': error?.field === field,
    'aria-describedby': [error?.field === field ? 'register-error' : null, hint].filter(Boolean).join(' ') || undefined,
  })

  return (
    <>
      <h1 className="app__title">Welcome to BoothBait</h1>
      <Panel heading="Join the game">
        <form className="app__stack" onSubmit={submit} noValidate>
          <p className="app__lead">
            {online ? 'Pick a name, then tap a boss on the Hub to fight it.' : 'Register, then walk to a boss and scan its rune stone to fight.'}
          </p>
          <div className="app-field">
            <label className="app-field__label" htmlFor="username">
              Your name
            </label>
            <input
              id="username"
              className="app-input"
              name="username"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="nickname"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={MAX_USERNAME_LENGTH * 2}
              {...marks('username', 'username-hint')}
              // Read-only rather than disabled: a disabled field drops focus and closes the phone's keyboard.
              readOnly={busy}
            />
            <p className="app-field__hint" id="username-hint">
              Everyone sees it on the leaderboard. Up to {MAX_USERNAME_LENGTH} characters, and no two players share a name.
            </p>
          </div>
          {!online && (
            <>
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
                  {...marks('email')}
                  readOnly={busy}
                />
              </div>
              <label className="app-check">
                <input
                  type="checkbox"
                  name="consent"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  {...marks('consent')}
                  disabled={busy}
                />
                <span>I agree that BoothBait stores my email address so the organizers can contact me about the game and prizes.</span>
              </label>
            </>
          )}
          {error && (
            <p className="app__error" id="register-error" role="alert">
              {error.message}
            </p>
          )}
          <Button type="submit" block disabled={busy}>
            <Icon name="sword" /> {busy ? 'Registering…' : 'Play'}
          </Button>
        </form>
      </Panel>
      {online && googleEnabled() && <SignInWithGoogle />}
    </>
  )
}

/** The online demo's way back in: a player who saved their account with Google signs in with it here. */
function SignInWithGoogle() {
  const actions = useGameActions()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function signIn(credential: string) {
    setBusy(true)
    setError(null)
    try {
      await actions.signInWithGoogle(credential)
      navigate('/hub', { replace: true })
    } catch (failure) {
      setError(
        isApiError(failure, 'account_not_found')
          ? 'No player is saved with this Google account yet. Pick a name above to play, and save it after your first fight.'
          : describeError(failure),
      )
      setBusy(false)
    }
  }

  return (
    <Panel heading="Played before?">
      <div className="app__stack">
        <p className="app__lead">If you saved your progress with Google, sign in to pick up where you left off.</p>
        <GoogleButton text="signin_with" onCredential={(credential) => void signIn(credential)} disabled={busy} />
        {error && (
          <p className="app__error" role="alert">
            {error}
          </p>
        )}
        <p className="app-field__hint">
          <a href="/privacy.html">Privacy</a>: we keep your name and game, and of Google only your account’s id.
        </p>
      </div>
    </Panel>
  )
}
