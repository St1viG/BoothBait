import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { FeedEvent } from '../../types'
import { feedIcon, timeAgo } from './feed.ts'
import { FeedList } from './FeedList.tsx'

const T0 = 1_765_000_000_000

describe('timeAgo', () => {
  it('rounds down to short words', () => {
    expect(timeAgo(T0, T0 + 3000)).toBe('just now')
    expect(timeAgo(T0, T0 + 42_000)).toBe('42 s ago')
    expect(timeAgo(T0, T0 + 5 * 60_000 + 59_000)).toBe('5 min ago')
    expect(timeAgo(T0, T0 + 2 * 60 * 60_000)).toBe('2 h ago')
    expect(timeAgo(T0 + 1000, T0)).toBe('just now')
  })
})

describe('FeedList', () => {
  const events: FeedEvent[] = Array.from({ length: 10 }, (_, i) => ({
    id: `e${i}`,
    at: T0 - i * 60_000,
    kind: i === 0 ? 'flag_captured' : 'round_started',
    message: `event ${i}`,
    poiId: null,
    username: null,
  }))

  it('shows the newest events with their age', () => {
    const html = renderToStaticMarkup(<FeedList events={events} serverNow={T0} limit={3} />)
    expect(html.match(/<li/g)).toHaveLength(3)
    expect(html).toContain('event 0')
    expect(html).toContain('2 min ago')
    expect(html).toContain('data-kind="flag_captured"')
  })

  it('says so while nothing has happened', () => {
    expect(renderToStaticMarkup(<FeedList events={[]} serverNow={T0} />)).toContain('Nothing has happened yet')
  })

  it('has an icon for captures and deaths', () => {
    expect(feedIcon('flag_captured')).toBe('flag')
    expect(feedIcon('player_died')).toBe('skull')
  })
})
