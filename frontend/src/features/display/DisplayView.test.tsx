import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { applyDisplayMessage, type DisplayState } from './displayState.ts'
import { DisplayView } from './DisplayView.tsx'
import { createDisplaySim } from './mockDisplay.ts'

const T0 = 1_765_000_000_000

/** Runs the simulation until `until` and returns what the display knows then. */
function stateAt(until: number): DisplayState {
  const sim = createDisplaySim(1, T0)
  let state = applyDisplayMessage(null, { type: 'display.snapshot', at: T0, data: sim.snapshot(T0) }, T0)
  for (let t = T0; t <= T0 + until; t += 250) {
    for (const message of sim.step(t)) state = applyDisplayMessage(state, message, t)
  }
  return state!
}

describe('DisplayView', () => {
  it('shows every panel with nothing going on', () => {
    const html = renderToStaticMarkup(<DisplayView state={stateAt(0)} serverNow={T0} />)
    for (const heading of ['Live fight', 'Leaderboard', 'Map', 'What&#x27;s happening']) expect(html).toContain(heading)
    expect(html).toContain('No fight right now')
    expect(html).toContain('marko_dev')
  })

  it('streams a running fight with its boss and question', () => {
    const state = stateAt(15_000)
    const html = renderToStaticMarkup(<DisplayView state={state} serverNow={T0 + 15_000} />)
    const round = state.snapshot.rounds[0]
    expect(round.status).toBe('running')
    expect(html).not.toContain('No fight right now')
    expect(html).toMatch(/Q\d+:/)
  })
})

describe('DisplayView live numbers', () => {
  it('counts running fights from the live rounds, not the last snapshot', () => {
    const state = stateAt(15_000)
    expect(state.snapshot.stats.activeRounds).toBe(0)
    const html = renderToStaticMarkup(<DisplayView state={state} serverNow={T0 + 15_000} idle />)
    expect(html).toMatch(/fights now"[^>]*><\/span> 1</)
    expect(html).toContain('bb-display--idle')
  })
})
