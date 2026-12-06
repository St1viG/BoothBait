import type { UnixMs } from '../../types/index.ts'
import { timeAgo } from '../display/feed.ts'
import type { LogLine } from './boothLog.ts'

export interface BoothLogProps {
  lines: LogLine[]
  serverNow: UnixMs
  /** How many lines fit the panel. */
  limit?: number
}

/** The fights blow by blow, newest on top, as a terminal scrolling in a HUD panel. */
export function BoothLog({ lines, serverNow, limit = 6 }: BoothLogProps) {
  const shown = lines.slice(0, limit)
  return (
    <section className="booth-panel booth-log" aria-labelledby="booth-log">
      <h2 className="booth-panel__tab" id="booth-log">
        Battle log
      </h2>
      {shown.length === 0 ? (
        <p className="booth-log__empty">Waiting for the first blow…</p>
      ) : (
        <ol className="booth-log__list" aria-live="polite">
          {shown.map((line) => (
            <li key={line.id} className="booth-log__line" data-tone={line.tone}>
              <span className="booth-log__mark" aria-hidden="true">
                {'>'}
              </span>
              <span className="booth-log__text">{line.text}</span>
              <span className="booth-log__when">{timeAgo(line.at, serverNow)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
