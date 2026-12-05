import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { LeaderboardEntry } from '../../types'
import { Leaderboard } from './Leaderboard.tsx'

const entries: LeaderboardEntry[] = Array.from({ length: 12 }, (_, i) => ({
  rank: i + 1,
  playerId: `p${i}`,
  username: `player${i}`,
  score: 500 - i * 10,
  flagsHeld: i === 0 ? 2 : 0,
}))

describe('Leaderboard', () => {
  it('shows the top places only', () => {
    const html = renderToStaticMarkup(<Leaderboard entries={entries} limit={5} />)
    expect(html.match(/<li/g)).toHaveLength(5)
    expect(html).toContain('player4')
    expect(html).not.toContain('player5')
  })

  it('marks the podium and the flags held', () => {
    const html = renderToStaticMarkup(<Leaderboard entries={entries} />)
    expect(html).toContain('data-place="1"')
    expect(html).toContain('2 flags held')
    expect(html.match(/data-place/g)).toHaveLength(3)
  })

  it('invites players while it is empty', () => {
    expect(renderToStaticMarkup(<Leaderboard entries={[]} />)).toContain('No players yet')
  })
})
