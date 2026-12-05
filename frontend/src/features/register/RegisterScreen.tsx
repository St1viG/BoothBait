import { type FormEvent, useEffect, useState } from 'react'
import { describeError, isApiError } from '../../api/index.ts'
import { Button, Icon, Panel } from '../../components/ui/index.ts'
import '../../lib/app-ui.css'
import { bossName, playerColor } from '../../lib/bosses.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import { warmBattle } from '../battle/preload.ts'
import { checkUsername, MAX_USERNAME_LENGTH } from './username.ts'

/**
 * Where a new player creates an account: they scanned the booth's code, now they
 * pick a name and go straight into their first fight there.
 */
export function RegisterScreen() {
  const actions = useGameActions()
  const boss = useGame((state) => state.scan?.result.poi.boss)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const [busy, setBusy] = useState(false)

  // Registering leads straight into a fight at this booth, so fetch it while the name is typed.
  const bossId = boss?.id
  useEffect(() => {
    if (bossId) warmBattle(bossId, playerColor(0))
  }, [bossId])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const checked = checkUsername(name)
    if (!checked.ok) {
      setError(checked.message)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await actions.register(checked.username)
    } catch (failure) {
      setExpired(isApiError(failure, 'code_expired'))
      setError(describeError(failure))
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className="app__title">Welcome to BoothBait</h1>
      <Panel heading="Pick your name">
        <form className="app__stack" onSubmit={submit} noValidate>
          <p className="app__lead">
            {boss ? `Your first fight is against ${bossName(boss.id)}, right here at our booth.` : 'Your first fight starts right away.'}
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
              aria-invalid={error !== null}
              aria-describedby={error ? 'username-error username-hint' : 'username-hint'}
              // Read-only rather than disabled: a disabled field drops focus and closes the phone's keyboard.
              readOnly={busy}
            />
            <p className="app-field__hint" id="username-hint">
              Everyone sees it on the leaderboard. Up to {MAX_USERNAME_LENGTH} characters, and no two players share a name.
            </p>
          </div>
          {error && (
            <p className="app__error" id="username-error" role="alert">
              {error}
            </p>
          )}
          {expired && (
            <p className="app-note">The booth code refreshes every few seconds. Point your camera at the booth screen again.</p>
          )}
          <Button type="submit" block disabled={busy}>
            <Icon name="sword" /> {busy ? 'Registering…' : 'Start fighting'}
          </Button>
        </form>
      </Panel>
    </>
  )
}
