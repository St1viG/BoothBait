import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminPage } from './AdminPage.tsx'
import { GameControls } from './GameControls.tsx'
import { createMockAdmin } from './mockAdmin.ts'
import { PoiPanel } from './PoiPanel.tsx'
import { PoolsPanel } from './PoolsPanel.tsx'
import { PrizesPanel } from './PrizesPanel.tsx'
import { SchedulePanel } from './SchedulePanel.tsx'
import { SettingsPanel } from './SettingsPanel.tsx'
import { StatsPanel } from './StatsPanel.tsx'

function stubPage(search: string, hash: string, session: string | null) {
  vi.stubGlobal('location', { search, hash })
  vi.stubGlobal('sessionStorage', {
    getItem: () => session,
    setItem: () => {},
    removeItem: () => {},
  })
}

describe('AdminPage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks for the password without a session', () => {
    stubPage('?mock=1', '', null)
    const html = renderToStaticMarkup(<AdminPage />)
    expect(html).toContain('Admin password')
    expect(html).not.toContain('Log out')
  })

  it('shows the tabs and opens the one in the URL with a session', () => {
    stubPage('?mock=1', '#pools', JSON.stringify({ token: 't', expiresAt: Date.now() + 60_000 }))
    const html = renderToStaticMarkup(<AdminPage />)
    expect(html).toContain('Log out')
    expect(html).toContain('Question pools')
    expect(html).toMatch(/aria-current="page"[^>]*>Question pools/)
  })
})

describe('admin panels', () => {
  it('each render a loading state before their data arrives', () => {
    const api = createMockAdmin({ delayMs: 0 })
    for (const Panel of [GameControls, PoiPanel, SettingsPanel, SchedulePanel, PrizesPanel, StatsPanel, PoolsPanel]) {
      expect(renderToStaticMarkup(<Panel api={api} onUnauthorized={() => {}} />)).toContain('Loading…')
    }
  })
})
