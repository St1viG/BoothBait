import { describe, expect, it } from 'vitest'
import { tabFromHash } from './tabs.ts'

describe('tabFromHash', () => {
  it('opens the tab in the URL, or the game', () => {
    expect(tabFromHash('#pools')).toBe('pools')
    expect(tabFromHash('')).toBe('game')
    expect(tabFromHash('#nope')).toBe('game')
  })
})
