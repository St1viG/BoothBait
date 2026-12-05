import { type FormEvent, useState } from 'react'
import { Button, Panel } from '../../components/ui/index.ts'
import type { LoginResponse } from '../../types'
import { useAction } from './hooks.ts'
import type { AdminBackend } from './mockAdmin.ts'

export interface LoginFormProps {
  api: AdminBackend
  onLogin: (login: LoginResponse) => void
}

/** The shared admin password from the server's ADMIN_PASSWORD. */
export function LoginForm({ api, onLogin }: LoginFormProps) {
  const [password, setPassword] = useState('')
  const action = useAction(() => {})

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const login = await action.run(() => api.login({ password }))
    if (login) onLogin(login)
  }

  return (
    <Panel heading="DungeonMaster" className="bb-admin__login">
      <form className="bb-admin__field" onSubmit={submit}>
        <label htmlFor="admin-password">Admin password</label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {action.error && (
          <p className="bb-admin__error" role="alert">
            {action.error}
          </p>
        )}
        <Button type="submit" block disabled={action.busy || password === ''}>
          {action.busy ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
    </Panel>
  )
}
