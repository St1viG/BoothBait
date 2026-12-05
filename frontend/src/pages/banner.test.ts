import { describe, expect, it } from 'vitest'
import { game } from '../store/fixtures.ts'
import { pickBanner } from './banner.ts'

const base = { game, connection: 'open', token: 'tok', boot: 'ready' } as const

describe('pickBanner', () => {
  it('says nothing while all is well', () => {
    expect(pickBanner(base)).toBeNull()
  })

  it('explains a game that is paused, over or not started', () => {
    expect(pickBanner({ ...base, game: { ...game, status: 'paused' } })?.text).toContain('paused')
    expect(pickBanner({ ...base, game: { ...game, status: 'ended' } })?.text).toContain('over')
    expect(pickBanner({ ...base, game: { ...game, status: 'not_started' } })?.text).toContain('not started')
    expect(pickBanner({ ...base, game: { ...game, status: 'paused' } })?.floating).toBe(false)
  })

  it('floats a lost connection over the page, so the answers do not move', () => {
    for (const connection of ['reconnecting', 'closed'] as const) {
      expect(pickBanner({ ...base, connection })).toMatchObject({ floating: true })
    }
  })

  it('does not mention the connection to someone who is not registered or still loading', () => {
    expect(pickBanner({ ...base, connection: 'closed', token: null })).toBeNull()
    expect(pickBanner({ ...base, connection: 'closed', boot: 'loading' })).toBeNull()
  })

  it('gives the same notice for the same state, as a store selector needs', () => {
    expect(pickBanner({ ...base, connection: 'closed' })).toBe(pickBanner({ ...base, connection: 'reconnecting' }))
  })
})
