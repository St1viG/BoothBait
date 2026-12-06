import { describe, expect, it } from 'vitest'
import { readScanLink } from './scanLink.ts'

describe('readScanLink', () => {
  it('takes the code out of a scan link, from any host', () => {
    expect(readScanLink('https://play.example.com/scan?code=clion.123.abc-_Z')).toBe('clion.123.abc-_Z')
    expect(readScanLink(' http://localhost:5173/scan?code=booth \n')).toBe('booth')
    expect(readScanLink('https://example.com/game/scan?code=a&x=1')).toBe('a')
  })

  it('takes a fixed code printed on its own', () => {
    const signature = 'AbC-_0123456789abcdefg'
    expect(readScanLink(`spot-1.static.${signature}`)).toBe(`spot-1.static.${signature}`)
    expect(readScanLink(` booth.booth.${signature}\n`)).toBe(`booth.booth.${signature}`)
  })

  it.each([
    'hello',
    'spot-1.static.tooshort',
    'spot-1.123456.AbC-_0123456789abcdefg',
    'www.static.example.com',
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
