import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerMessage } from '../../types'
import { applyDisplayMessage, type DisplayState } from './displayState.ts'
import { createDisplaySim, mockDisplayTransport, wantsMock } from './mockDisplay.ts'

const T0 = 1_765_000_000_000

describe('createDisplaySim', () => {
  it('starts with POIs, a leaderboard and a feed', () => {
    const snapshot = createDisplaySim(1, T0).snapshot(T0)
    expect(snapshot.pois.length).toBeGreaterThan(3)
    expect(snapshot.leaderboard[0].rank).toBe(1)
    expect(snapshot.feed.length).toBeGreaterThan(0)
  })

  it('plays fights to the end, and the reducer can follow every message', () => {
    const sim = createDisplaySim(7, T0)
    let state: DisplayState | null = null
    state = applyDisplayMessage(state, { type: 'display.snapshot', at: T0, data: sim.snapshot(T0) }, T0)
    const seen = new Set<ServerMessage['type']>()
    for (let t = T0; t < T0 + 5 * 60_000; t += 500) {
      for (const message of sim.step(t)) {
        seen.add(message.type)
        state = applyDisplayMessage(state, message, t)
      }
    }
    for (const type of ['round.updated', 'question', 'answer.result', 'feed.event', 'display.snapshot'] as const) {
      expect(seen).toContain(type)
    }
    expect(state!.ended.length).toBeGreaterThan(0)
    expect(state!.snapshot.pois.some((p) => p.holder !== null)).toBe(true)
  })

  it('pays flag holders every 10 s, as the server does', () => {
    const sim = createDisplaySim(7, T0)
    // Play on to just before a payout at which someone holds a flag.
    let pay = T0
    do sim.step((pay += 10_000) - 1)
    while (!sim.snapshot(pay - 1).pois.some((p) => p.holder) && pay < T0 + 10 * 60_000)
    const holder = sim.snapshot(pay - 1).pois.find((p) => p.holder)!.holder!.username
    const flags = sim.snapshot(pay - 1).pois.filter((p) => p.holder?.username === holder).length
    const scoreOf = (at: number) => sim.snapshot(at).leaderboard.find((e) => e.username === holder)!.score
    const before = scoreOf(pay - 1)

    const messages = sim.step(pay)
    expect(messages.map((m) => m.type)).toEqual(['display.snapshot'])
    // 10 points a minute, for 10 s, for each flag.
    expect(scoreOf(pay)).toBe(before + 2 * flags)
  })

  it('is the same for the same seed', () => {
    const run = () => {
      const sim = createDisplaySim(3, T0)
      return JSON.stringify(sim.step(T0 + 60_000))
    }
    expect(run()).toBe(run())
  })
})

describe('mockDisplayTransport', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sends a snapshot first, then live messages until closed', () => {
    const messages: ServerMessage[] = []
    const connection = mockDisplayTransport().connect(
      { type: 'hello', role: 'display', token: null },
      { onMessage: (m) => messages.push(m), onStatus: vi.fn(), onRejected: vi.fn() },
    )
    expect(messages[0].type).toBe('display.snapshot')
    vi.advanceTimersByTime(20_000)
    const count = messages.length
    expect(count).toBeGreaterThan(1)
    connection.close()
    vi.advanceTimersByTime(20_000)
    expect(messages).toHaveLength(count)
  })
})

describe('wantsMock', () => {
  it('follows the player app switch', () => {
    expect(wantsMock('')).toBe(false)
    expect(wantsMock('?mock=0')).toBe(false)
    expect(wantsMock('?mock=1')).toBe(true)
  })
})
