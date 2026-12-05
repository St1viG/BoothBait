import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { readyState, renderWithState } from '../store/testing.tsx'
import { AppScreen } from './AppScreen.tsx'
import { ScreenBoundary, ScreenFailed, ScreenPending } from './ScreenBoundary.tsx'

describe('ScreenBoundary', () => {
  it('turns a failed screen into a state that offers a reload', () => {
    expect(ScreenBoundary.getDerivedStateFromError()).toEqual({ failed: true })
    const html = renderToStaticMarkup(<ScreenFailed />)
    expect(html).toContain('Reload')
    expect(html).toContain('role="alert"')
  })

  it('shows what it wraps when nothing failed', () => {
    expect(renderToStaticMarkup(<ScreenBoundary>fine</ScreenBoundary>)).toBe('fine')
  })

  it('has a placeholder with a status for a screen that is still downloading', () => {
    expect(renderToStaticMarkup(<ScreenPending onPending={() => {}} />)).toContain('role="status"')
  })
})

describe('AppScreen', () => {
  it('shows the placeholder, not a blank page, for a screen whose code has not arrived', () => {
    const html = renderToStaticMarkup(<AppScreen screen={{ name: 'profile' }} onSkipEmail={() => {}} />)
    expect(html).toContain('One moment')
  })

  it('draws the first screens without waiting', () => {
    const html = renderWithState(<AppScreen screen={{ name: 'menu' }} onSkipEmail={() => {}} />, readyState())
    expect(html).toContain('DUNGEON')
    expect(html).not.toContain('One moment')
  })
})
