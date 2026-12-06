import { describe, expect, it } from 'vitest'
import { initialState } from '../../store/index.ts'
import { poi as fixture } from '../../store/fixtures.ts'
import { readyState, renderWithState } from '../../store/testing.tsx'
import { doorFrame, doorPosition, ENTER_TICK } from './doorEntry.ts'
import { HowToPlayScreen, LeaderboardScreen, MapScreen, TitleMenu } from './index.ts'
import { spotStatus } from './spots.ts'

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

describe('the doors', () => {
  it('are closed until START', () => {
    const html = renderWithState(<TitleMenu />, visitor)
    expect(html).toContain('data-door="closed"')
    expect(html).toContain('data-frame="0"')
    expect(html).not.toContain('inert')
  })

  it('swing open once, then repeat the light of the open doorway', () => {
    const frames = Array.from({ length: ENTER_TICK + 1 }, (_, tick) => doorFrame(tick))
    expect(frames.slice(0, 17)).toEqual(Array.from({ length: 17 }, (_, frame) => frame))
    expect(frames.slice(17)).toEqual([17, 18, 19, 16, 17, 18, 19, 16, 17])
  })

  it('are cut from a sheet of 5 by 4 frames', () => {
    expect(doorPosition(0)).toBe('0% 0%')
    expect(doorPosition(4)).toBe('100% 0%')
    expect(doorPosition(5)).toMatch(/^0% 33\.3+\d*%$/)
    expect(doorPosition(19)).toBe('100% 100%')
  })
})

describe('the pages of the menu', () => {
  it('sends a new visitor to the booth from the map', () => {
    expect(renderWithState(<MapScreen />, visitor)).toContain('booth')
    expect(renderWithState(<MapScreen />, readyState())).not.toContain('New here?')
  })

  it('says that the map is on its way', () => {
    expect(renderWithState(<MapScreen />, visitor)).toContain('Loading the map')
  })

  it('describes a spot by its boss and its flag', () => {
    const spot = fixture
    const holder = { playerId: 'p9', username: 'ana', timeMs: 1, capturedAt: 0, passivePointsPerMinute: 10 }
    expect(spotStatus(spot, 'me')).toBe(`${spot.boss?.name} · flag is free`)
    expect(spotStatus({ ...spot, holder }, 'me')).toContain("ana's flag")
    expect(spotStatus({ ...spot, holder }, 'p9')).toContain('your flag')
    expect(spotStatus({ ...spot, roundStatus: 'running' }, 'me')).toContain('fight in progress')
    expect(spotStatus({ ...spot, kind: 'booth', boss: null, capturable: false }, undefined)).toBe('No boss · our booth')
  })

  it('explains the game', () => {
    expect(renderWithState(<HowToPlayScreen />, visitor)).toContain('capture the flag')
  })

  it('says that the ranking is on its way', () => {
    expect(renderWithState(<LeaderboardScreen />, visitor)).toContain('Loading the ranking')
  })
})
