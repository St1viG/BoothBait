import { Icon } from '../../components/ui/index.ts'
import type { FeedEvent, UnixMs } from '../../types'
import { feedIcon, timeAgo } from './feed.ts'
import './feed.css'

export interface FeedListProps {
  events: FeedEvent[]
  serverNow: UnixMs
  limit?: number
}

/** What happened lately, newest first. */
export function FeedList({ events, serverNow, limit = 8 }: FeedListProps) {
  if (events.length === 0) return <p className="bb-feed__time">Nothing has happened yet.</p>
  return (
    <ol className="bb-feed" aria-live="polite">
      {events.slice(0, limit).map((event) => (
        <li key={event.id} className="bb-feed__event" data-kind={event.kind}>
          <Icon name={feedIcon(event.kind)} size={20} />
          <span>{event.message}</span>
          <time className="bb-feed__time" dateTime={new Date(event.at).toISOString()}>
            {timeAgo(event.at, serverNow)}
          </time>
        </li>
      ))}
    </ol>
  )
}
