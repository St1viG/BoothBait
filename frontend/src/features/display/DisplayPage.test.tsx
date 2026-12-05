import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DisplayPage } from './DisplayPage.tsx'

describe('DisplayPage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says it is connecting until the first snapshot', () => {
    vi.stubGlobal('location', { search: '?mock=1' })
    expect(renderToStaticMarkup(<DisplayPage />)).toContain('Connecting')
  })
})
