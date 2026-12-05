import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { createApiClient } from '../../api/index.ts'
import { Button } from '../../components/ui/index.ts'
import { clearAdminSession, loadAdminSession, saveAdminSession, type AdminSession } from './adminSession.ts'
import { GameControls } from './GameControls.tsx'
import { LoginForm } from './LoginForm.tsx'
import { type AdminBackend, createMockAdmin } from './mockAdmin.ts'
import type { PanelProps } from './panelProps.ts'
import { PoiPanel } from './PoiPanel.tsx'
import { PoolsPanel } from './PoolsPanel.tsx'
import { PrizesPanel } from './PrizesPanel.tsx'
import { SchedulePanel } from './SchedulePanel.tsx'
import { SettingsPanel } from './SettingsPanel.tsx'
import { StatsPanel } from './StatsPanel.tsx'
import { ADMIN_TABS, type AdminTab, tabFromHash } from './tabs.ts'
import './admin.css'

const PANELS: Record<AdminTab, (props: PanelProps) => ReactNode> = {
  game: GameControls,
  pois: PoiPanel,
  settings: SettingsPanel,
  schedule: SchedulePanel,
  prizes: PrizesPanel,
  stats: StatsPanel,
  pools: PoolsPanel,
}

/** The same switch as the player app: ?mock=1 on, ?mock=0 or nothing off. */
function wantsMock(search: string): boolean {
  const value = new URLSearchParams(search).get('mock')
  return value !== null && value !== '0'
}

/**
 * The DungeonMaster admin panel, at /admin.
 * Add ?mock=1 to try it without the backend; the password is "admin".
 */
export function AdminPage() {
  const [session, setSession] = useState<AdminSession | null>(() => loadAdminSession())
  const [tab, setTab] = useState<AdminTab>(() => tabFromHash(location.hash))
  const [expired, setExpired] = useState(false)

  const api: AdminBackend = useMemo(
    () =>
      wantsMock(location.search)
        ? createMockAdmin()
        : createApiClient({ getToken: () => loadAdminSession()?.token ?? null }),
    [],
  )

  const onUnauthorized = useCallback(() => {
    clearAdminSession()
    setSession(null)
    setExpired(true)
  }, [])

  if (!session) {
    return (
      <div className="bb-root bb-admin bb-admin--center">
        {expired && <p className="bb-admin__error">Your session has expired. Log in again.</p>}
        <LoginForm
          api={api}
          onLogin={(login) => {
            setSession(saveAdminSession(login))
            setExpired(false)
          }}
        />
      </div>
    )
  }

  const Current = PANELS[tab]
  return (
    <div className="bb-root bb-admin">
      <header className="bb-admin__top">
        <h1 className="bb-admin__title">DungeonMaster</h1>
        <nav className="bb-admin__tabs" aria-label="Admin sections">
          {ADMIN_TABS.map((t) => (
            <Button
              key={t.id}
              variant={t.id === tab ? 'primary' : 'secondary'}
              className="bb-admin__tab"
              aria-current={t.id === tab ? 'page' : undefined}
              onClick={() => {
                setTab(t.id)
                history.replaceState(null, '', `#${t.id}`)
              }}
            >
              {t.label}
            </Button>
          ))}
          <Button
            variant="danger"
            onClick={() => {
              clearAdminSession()
              setSession(null)
            }}
          >
            Log out
          </Button>
        </nav>
      </header>
      <Current api={api} onUnauthorized={onUnauthorized} />
    </div>
  )
}
