import { describe, expect, it } from 'vitest'
import { readScanLink } from './scanLink.ts'

describe('readScanLink', () => {
  it('takes the code out of a scan link, from any host', () => {
    expect(readScanLink('https://play.example.com/scan?code=clion.123.abc-_Z')).toBe('clion.123.abc-_Z')
    expect(readScanLink(' http://localhost:5173/scan?code=booth \n')).toBe('booth')
    expect(readScanLink('https://example.com/game/scan?code=a&x=1')).toBe('a')
  })

  it.each([
    'hello',
    '/scan?code=a',
    'https://example.com/scan',
    'https://example.com/scan?code=',
    'https://example.com/other?code=a',
    'https://example.com/rescan?code=a',
    'javascript:/scan?code=a',
    'WIFI:S:venue;T:WPA;P:secret;;',
  ])('ignores %s', (text) => {
    expect(readScanLink(text)).toBeNull()
  })
})
