import { describe, expect, it } from 'vitest'
import { initialState } from '../../store/index.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import { HowToPlayScreen, LeaderboardScreen, MapScreen, TitleMenu } from './index.ts'

const visitor = initialState({ token: null, ackedRoundId: null, hint: null })

describe('TitleMenu', () => {
  it('names the game and leads to the map, the rules and the leaderboard', () => {
    const html = renderWithState(<TitleMenu />, visitor)
    expect(html).toContain('DUNGEON')
    for (const path of ['/map', '/how-to-play', '/leaderboard']) expect(html).toContain(`href="${path}"`)
  })

  it('offers the profile only to a registered player', () => {
    expect(renderWithState(<TitleMenu />, visitor)).not.toContain('href="/profile"')
    expect(renderWithState(<TitleMenu />, readyState())).toContain('href="/profile"')
  })
})

describe('the pages of the menu', () => {
  it('sends a new visitor to the booth from the map', () => {
    expect(renderWithState(<MapScreen />, visitor)).toContain('booth')
    expect(renderWithState(<MapScreen />, readyState())).not.toContain('New here?')
  })

  it('explains the game', () => {
    expect(renderWithState(<HowToPlayScreen />, visitor)).toContain('capture the flag')
  })

  it('says that the ranking is on its way', () => {
    expect(renderWithState(<LeaderboardScreen />, visitor)).toContain('Loading the ranking')
  })
})
