import { describe, expect, it } from 'vitest'
import { parseRoute } from './router.ts'

describe('the scanner path', () => {
  it('is not the path of a scanned link', () => {
    expect(parseRoute('/scanner')).toEqual({ name: 'scanner' })
  })
})

describe('parseRoute', () => {
  it('reads the code of a scanned link', () => {
    expect(parseRoute('/scan?code=abc123')).toEqual({ name: 'scan', code: 'abc123' })
  })

  it('keeps a scan without a code, so the page can say so', () => {
    expect(parseRoute('/scan')).toEqual({ name: 'scan', code: null })
    expect(parseRoute('/scan?code=')).toEqual({ name: 'scan', code: null })
  })

  it('does not split an encoded code', () => {
    expect(parseRoute('/scan?code=a%2Bb%3D%3D')).toEqual({ name: 'scan', code: 'a+b==' })
  })

  it('knows the pages of the menu and treats anything else as home', () => {
    for (const name of ['profile', 'map', 'how-to-play', 'leaderboard']) expect(parseRoute(`/${name}`)).toEqual({ name })
    expect(parseRoute('/')).toEqual({ name: 'home' })
    expect(parseRoute('/nonsense?code=abc')).toEqual({ name: 'home' })
  })
})
