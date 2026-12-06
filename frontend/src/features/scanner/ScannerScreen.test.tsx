import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ScannerScreen } from './ScannerScreen.tsx'

describe('ScannerScreen', () => {
  const html = renderToString(<ScannerScreen />)

  it('frames the camera in wood, inside the ring of runes', () => {
    expect(html).toContain('aria-label="Back to the hub"')
    expect(html).toContain('>Scan a rune stone</h1>')
    expect(html).toContain('class="rune-circle"')
    expect(html.match(/class="rune-circle__rune[ "]/g)).toHaveLength(16)
    expect(html.match(/scanner__bar /g)).toHaveLength(8)
  })

  it('explains rune stones, and offers no box to type a code into', () => {
    expect(html).toContain('Rune stones are QR codes')
    expect(html).toContain("phone&#x27;s own camera app")
    expect(html).not.toContain('Enter code')
    expect(html).not.toContain('<input')
  })
})
