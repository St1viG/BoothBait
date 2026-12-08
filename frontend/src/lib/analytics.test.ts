import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyticsEnabled, withoutQuery } from './analytics.ts'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('analyticsEnabled', () => {
  it('is on only in the online demo’s production build', () => {
    vi.stubEnv('PROD', true)
    expect(analyticsEnabled()).toBe(false)
    vi.stubEnv('VITE_GAME_MODE', 'online')
    expect(analyticsEnabled()).toBe(true)
    vi.stubEnv('PROD', false)
    expect(analyticsEnabled()).toBe(false)
  })
})

describe('withoutQuery', () => {
  it('sends the path of a scan link without its code', () => {
    const event = withoutQuery({ type: 'pageview', url: 'https://game.example/scan?code=spot-1.static.secret#top' })
    expect(event).toEqual({ type: 'pageview', url: 'https://game.example/scan' })
  })
})
