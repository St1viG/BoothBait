import { renderToStaticMarkup } from 'react-dom/server'
import { encode } from 'uqr'
import { describe, expect, it } from 'vitest'
import { QrCode } from './QrCode.tsx'
import { qrPath } from './qrPath.ts'

describe('qrPath', () => {
  it('draws one square per dark module, offset by the border', () => {
    const { data } = encode('https://example.com/scan?code=x', { border: 0 })
    const dark = data.flat().filter(Boolean).length
    const path = qrPath(data, 4)
    expect(path.match(/M/g)).toHaveLength(dark)
    expect(path.startsWith('M4 4')).toBe(true)
  })
})

describe('QrCode', () => {
  it('renders a labelled SVG with a quiet zone', () => {
    const html = renderToStaticMarkup(<QrCode value="https://example.com/scan?code=x" label="Scan to fight" />)
    const { size } = encode('https://example.com/scan?code=x', { ecc: 'M', border: 0 })
    expect(html).toContain('aria-label="Scan to fight"')
    expect(html).toContain(`viewBox="0 0 ${size + 8} ${size + 8}"`)
  })
})
