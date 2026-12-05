import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MOCK_SCENARIOS, mockSnapshot } from './mockTablet.ts'
import { TabletView } from './TabletView.tsx'

const T0 = 1_765_000_000_000

function render(scenario: Parameters<typeof mockSnapshot>[0], offsetMs = 0) {
  return renderToStaticMarkup(<TabletView snapshot={mockSnapshot(scenario, T0, T0 + offsetMs)} serverNow={T0 + offsetMs} />)
}

describe('TabletView', () => {
  it('renders every mock scenario', () => {
    for (const scenario of MOCK_SCENARIOS) expect(render(scenario)).toContain('bb-tablet')
  })

  it('shows the QR code, the boss and the free flag while idle', () => {
    const html = render('cycle')
    expect(html).toContain('<svg')
    expect(html).toContain('PyCharm')
    expect(html).toContain('Flag is free')
  })

  it('shows the countdown and players while forming', () => {
    const html = render('cycle', 20_000)
    expect(html).toContain('0:05')
    expect(html).toContain('3 / 5 players')
    expect(html).toContain('jelena')
    expect(html).toContain('<svg')
  })

  it('hides the QR code when the round is full or running', () => {
    expect(render('full')).not.toContain('<svg')
    const running = render('cycle', 30_000)
    expect(running).toContain('Fight in progress')
    expect(running).not.toContain('<svg')
  })

  it('names the holder and the time to beat', () => {
    expect(render('cycle', 61_000)).toContain('21.4 s')
  })

  it('counts down a time of peace', () => {
    const html = render('peace')
    expect(html).toContain('Time of peace')
    expect(html).toContain('20:00')
  })
})
