import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StatusBar } from './StatusBar.tsx'

const game = {
  status: 'paused' as const,
  pauseKind: 'manual' as const,
  resumesAt: null,
  nextPeaceAt: null,
  endsAt: null,
  fightsBlockedAt: null,
  nextFlagResetAt: null,
}

describe('StatusBar', () => {
  it('shows the game line, the live numbers and a lost connection', () => {
    const html = renderToStaticMarkup(
      <StatusBar game={game} stats={{ players: 42, activeRounds: 3, pois: [] }} serverNow={0} offline />,
    )
    expect(html).toContain('data-tone="alert"')
    expect(html).toContain('The game is paused')
    expect(html).toContain('42')
    expect(html).toContain('reconnecting')
  })
})
