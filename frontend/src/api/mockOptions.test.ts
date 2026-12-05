import { describe, expect, it } from 'vitest'
import { mockOptionsFromSearch } from './index.ts'

describe('mockOptionsFromSearch', () => {
  it('reads nothing from a plain link', () => {
    expect(mockOptionsFromSearch('')).toEqual({})
    expect(mockOptionsFromSearch('?code=booth&mock=1')).toEqual({})
  })

  it('shortens the join window and keeps the bots away', () => {
    expect(mockOptionsFromSearch('?mock=1&mockJoinMs=2000&mockBots=0')).toEqual({ joinWindowMs: 2000, bots: false })
  })

  it('ignores values that make no sense', () => {
    expect(mockOptionsFromSearch('?mockJoinMs=abc&mockBots=1')).toEqual({})
    expect(mockOptionsFromSearch('?mockJoinMs=0')).toEqual({})
    expect(mockOptionsFromSearch('?mockJoinMs=')).toEqual({})
  })
})
