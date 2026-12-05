import { describe, expect, it } from 'vitest'
import { poi, scanResult } from '../../store/fixtures.ts'
import type { ScanOutcome } from '../../types/index.ts'
import { describeScan } from './describeScan.ts'

const scan = (outcome: ScanOutcome, retryAt: number | null = null) => describeScan(scanResult({ outcome, round: null, retryAt }))

describe('describeScan', () => {
  it('says something specific for every refusal', () => {
    const outcomes: ScanOutcome[] = [
      'go_to_booth',
      'round_running',
      'round_full',
      'cooldown',
      'holder',
      'paused',
      'closing_soon',
      'not_started',
      'ended',
      'unavailable',
      'already_fighting',
    ]
    const titles = outcomes.map((outcome) => scan(outcome).title)
    expect(new Set(titles).size).toBe(outcomes.length)
    for (const outcome of outcomes) expect(scan(outcome).body.length, outcome).toBeGreaterThan(20)
  })

  it('sends a stranger to the booth', () => {
    expect(scan('go_to_booth')).toMatchObject({ title: 'Register at our booth first', icon: 'qr' })
  })

  it('tells a player to wait when a round is running or full, naming the boss and the spot', () => {
    const message = describeScan(scanResult({ outcome: 'round_running', round: null }))
    expect(message.body).toContain('PyCharm')
    expect(message.body).toContain(poi.name)
    expect(message.body).toContain('wait')
    expect(scan('round_full').body).toContain('Five players')
  })

  it('counts a cooldown down to when it ends', () => {
    expect(scan('cooldown', 99_000)).toMatchObject({ countdownTo: 99_000, countdownLabel: 'You can fight here again in' })
  })

  it('counts to the end of a time of peace when it is known, and only then', () => {
    expect(scan('paused', 50_000).countdownTo).toBe(50_000)
    expect(scan('paused').countdownTo).toBeNull()
    expect(scan('paused').countdownLabel).toBeNull()
    expect(scan('closing_soon').countdownTo).toBeNull()
  })

  it('tells a flag holder that the flag is theirs', () => {
    expect(scan('holder').title).toBe('This flag is already yours')
  })

  it('copes with a POI that has no boss', () => {
    const message = describeScan(scanResult({ outcome: 'round_running', round: null, poi: { ...poi, boss: null } }))
    expect(message.body).toContain('the boss')
  })
})
