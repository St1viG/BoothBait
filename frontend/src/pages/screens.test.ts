import { describe, expect, it } from 'vitest'
import { answerResult, fighter, fightResult, profile, round, scanResult, snapshot } from '../store/fixtures.ts'
import type { ScanOutcome } from '../types/index.ts'
import { type GameState, initialState, reduce } from '../store/index.ts'
import { focusKey, pickScreen } from './screens.ts'

const home = { name: 'home' } as const
const options = { emailSkipped: false }

function ready(overrides: Partial<GameState> = {}): GameState {
  const state = reduce(initialState({ token: 'tok', ackedRoundId: null, hint: null }), {
    type: 'snapshot',
    snapshot: snapshot(),
    receivedAt: 0,
  })
  return { ...state, ...overrides }
}

const name = (state: GameState, route = home as Parameters<typeof pickScreen>[1], skipped = false) =>
  pickScreen(state, route, { emailSkipped: skipped }).name

describe('pickScreen', () => {
  it('waits for the server, and says when it cannot be reached', () => {
    const loading = initialState({ token: 'tok', ackedRoundId: null, hint: null })
    expect(name(loading)).toBe('loading')
    expect(name(reduce(loading, { type: 'offline' }))).toBe('offline')
  })

  it('opens on the title menu, registered or not', () => {
    expect(name(initialState({ token: null, ackedRoundId: null, hint: null }))).toBe('menu')
    expect(name(ready())).toBe('menu')
  })

  it('opens the pages of the menu by their paths', () => {
    const visitor = initialState({ token: null, ackedRoundId: null, hint: null })
    for (const page of ['hub', 'dungeons', 'map', 'camp', 'how-to-play'] as const) {
      expect(name(visitor, { name: page })).toBe(page)
      expect(name(ready(), { name: page })).toBe(page)
    }
  })

  it('opens the Camp for the leaderboard and the profile, which are tabs of it', () => {
    const visitor = initialState({ token: null, ackedRoundId: null, hint: null })
    for (const page of ['leaderboard', 'profile'] as const) {
      expect(name(ready(), { name: page })).toBe('camp')
      expect(name(visitor, { name: page })).toBe('camp')
    }
  })

  it('puts a fight before a page of the menu', () => {
    expect(name(ready({ round: round() }), { name: 'map' })).toBe('battle')
  })

  it('handles a scanned link before everything but the connection', () => {
    const route = { name: 'scan', code: 'abc' } as const
    expect(pickScreen(ready(), route, options)).toEqual({ name: 'scan-entry', code: 'abc' })
    // A result still on the screen must not swallow a code the player has just scanned.
    expect(name(ready({ result: fightResult() }), route)).toBe('scan-entry')
    expect(name(ready({ result: fightResult() }))).toBe('result')
    expect(name(initialState({ token: 'tok', ackedRoundId: null, hint: null }), route)).toBe('loading')
  })

  it('opens the scanner over a refused scan, but never over a fight', () => {
    const route = { name: 'scanner' } as const
    expect(name(initialState({ token: null, ackedRoundId: null, hint: null }), route)).toBe('scanner')
    expect(name(ready({ scan: { result: scanResult({ outcome: 'cooldown' }) } as GameState['scan'] }), route)).toBe('scanner')
    expect(name(ready({ round: round() }), route)).toBe('battle')
    expect(name(ready({ result: fightResult() }), route)).toBe('result')
  })

  it('shows the join countdown, then the fight', () => {
    const forming = round({ status: 'forming', fighters: [fighter({ status: 'waiting' })] })
    expect(name(ready({ round: forming }))).toBe('join')
    expect(name(ready({ round: round() }))).toBe('battle')
  })

  it('shows a result over a fight that is still going for others', () => {
    expect(name(ready({ round: round(), result: fightResult() }))).toBe('result')
  })

  it('waits for the result instead of showing the profile once the player is out of the round', () => {
    expect(name(ready({ round: round({ fighters: [fighter({ status: 'died' })] }) }))).toBe('finishing')
    expect(name(ready({ round: round({ status: 'ended', fighters: [fighter({ status: 'beaten' })] }) }))).toBe('finishing')
    const out = ready({ round: round({ fighters: [fighter({ status: 'died' })] }) })
    expect(name({ ...out, result: fightResult({ outcome: 'died' }) })).toBe('result')
  })

  it('does not wait for a result of a round the player was never in', () => {
    expect(name(ready({ round: round({ fighters: [] }) }))).toBe('menu')
  })

  it('registers a new player at the booth, and explains a refusal', () => {
    const scanned = (outcome: ScanOutcome) =>
      reduce(ready(), { type: 'scanned', code: 'x', result: scanResult({ outcome, round: null }), receivedAt: 0 })

    expect(name(scanned('register'))).toBe('register')
    for (const outcome of ['go_to_booth', 'round_running', 'round_full', 'cooldown', 'holder', 'paused', 'closing_soon'] as const) {
      expect(name(scanned(outcome)), outcome).toBe('scan')
    }
  })

  it('goes straight to the fight after joining, without a scan screen', () => {
    const state = reduce(ready(), { type: 'scanned', code: 'x', result: scanResult(), receivedAt: 0 })
    expect(name(state)).toBe('join')
  })

  it('asks for an email after the first fight, until the player says later', () => {
    const needs = ready({ profile: { ...profile, needsEmail: true } })
    expect(name(needs)).toBe('email')
    expect(name(needs, home, true)).toBe('menu')
  })

  it('never shows the email prompt over a fight or a result', () => {
    const needs = { profile: { ...profile, needsEmail: true } }
    expect(name(ready({ ...needs, round: round() }))).toBe('battle')
    expect(name(ready({ ...needs, result: fightResult() }))).toBe('result')
  })

  it('moves on from the result and its scan once the result is seen', () => {
    let state = reduce(ready(), { type: 'scanned', code: 'x', result: scanResult(), receivedAt: 0 })
    state = reduce(state, { type: 'answered', result: answerResult() })
    state = reduce(state, { type: 'fightEnded', result: fightResult() })
    expect(name(state)).toBe('result')
    state = reduce(state, { type: 'acknowledge' })
    expect(name(state)).toBe('email')
  })
})

describe('focusKey', () => {
  it('is the screen name, and a different key while the screen downloads, so focus moves again when it arrives', () => {
    expect(focusKey({ name: 'battle' }, false)).toBe('battle')
    expect(focusKey({ name: 'battle' }, true)).not.toBe(focusKey({ name: 'battle' }, false))
    expect(focusKey({ name: 'battle' }, true)).not.toBe(focusKey({ name: 'result' }, true))
  })
})
