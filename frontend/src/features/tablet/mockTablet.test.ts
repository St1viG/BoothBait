import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerMessage } from '../../types'
import { MOCK_SCENARIOS, mockSnapshot, mockTransport, parseMockScenario } from './mockTablet.ts'
import { tabletScreen } from './tabletState.ts'

const T0 = 1_765_000_000_000

describe('mockSnapshot', () => {
  it('loops through idle, forming, running and idle with a holder', () => {
    const at = (ms: number) => tabletScreen(mockSnapshot('cycle', T0, T0 + ms), T0 + ms)
    expect(at(1000).kind).toBe('idle')
    expect(at(20_000)).toMatchObject({ kind: 'forming', msLeft: 5000, full: false })
    expect(at(30_000).kind).toBe('running')
    expect(at(61_000).kind).toBe('idle')
    expect(mockSnapshot('cycle', T0, T0 + 61_000).poi.holder?.username).toBe('ana')
  })

  it('has a screen for every fixed scenario', () => {
    const kinds = MOCK_SCENARIOS.filter((s) => s !== 'cycle').map((s) => tabletScreen(mockSnapshot(s, T0, T0), T0).kind)
    expect(kinds).toEqual(['not_started', 'paused', 'paused', 'ended', 'no_boss', 'closing_soon', 'forming'])
  })
})

describe('mockTransport', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sends snapshots until closed', () => {
    const messages: ServerMessage[] = []
    const onStatus = vi.fn()
    const connection = mockTransport('paused').connect(
      { type: 'hello', role: 'tablet', token: 'mock' },
      { onMessage: (m) => messages.push(m), onStatus, onRejected: vi.fn() },
    )
    expect(onStatus).toHaveBeenCalledWith('open')
    vi.advanceTimersByTime(1000)
    expect(messages).toHaveLength(3)
    expect(messages.every((m) => m.type === 'tablet.snapshot')).toBe(true)
    connection.close()
    vi.advanceTimersByTime(1000)
    expect(messages).toHaveLength(3)
  })
})

describe('parseMockScenario', () => {
  it('follows the player app switch and picks a scenario by name', () => {
    expect(parseMockScenario('')).toBeNull()
    expect(parseMockScenario('?mock=0')).toBeNull()
    expect(parseMockScenario('?mock=1')).toBe('cycle')
    expect(parseMockScenario('?mock=paused')).toBe('paused')
    expect(parseMockScenario('?mock=nonsense')).toBe('cycle')
  })
})
