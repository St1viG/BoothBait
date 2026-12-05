import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TabletPage } from './TabletPage.tsx'

describe('TabletPage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks for a pairing code when the tablet has no token', () => {
    vi.stubGlobal('location', { search: '' })
    const html = renderToStaticMarkup(<TabletPage />)
    expect(html).toContain('Pair this tablet')
    expect(html).toContain('id="pairing-code"')
    // The button stays off until a code is typed.
    expect(html).toMatch(/<button[^>]*disabled/)
  })

  it('goes straight to the live view with the mock switch on', () => {
    vi.stubGlobal('location', { search: '?mock=1' })
    expect(renderToStaticMarkup(<TabletPage />)).toContain('Connecting')
  })
})
