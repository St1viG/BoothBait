/** The booth's battle log: a line for each blow, start and end of the fights, read from the live messages. */
import type { DisplaySnapshot, FeedEvent, ServerMessage, UnixMs } from '../../types/index.ts'
import { dungeonName } from '../hub/hubView.ts'

/** How a line is coloured: the player hits, hits hard, gets hit, or something else happens. */
export type LogTone = 'hit' | 'crit' | 'hurt' | 'start' | 'win' | 'down' | 'info'

export interface LogLine {
  id: string
  at: UnixMs
  tone: LogTone
  text: string
}

/** How many lines the log keeps. */
export const LOG_LIMIT = 14

const FEED_TONES: Partial<Record<FeedEvent['kind'], LogTone>> = {
  round_started: 'start',
  flag_captured: 'win',
  player_died: 'down',
  player_left: 'down',
}

function feedLine(event: FeedEvent): LogLine {
  return { id: event.id, at: event.at, tone: FEED_TONES[event.kind] ?? 'info', text: event.message }
}

/** The log the screen starts with: the feed the first snapshot carries. */
export function logFromSnapshot(snapshot: DisplaySnapshot): LogLine[] {
  return snapshot.feed.slice(0, LOG_LIMIT).map(feedLine)
}

/** The boss of the round's spot, by the name the map gives it. */
function bossOfRound(snapshot: DisplaySnapshot, roundId: string): string {
  const round = snapshot.rounds.find((r) => r.id === roundId)
  const poi = round ? snapshot.pois.find((p) => p.id === round.poiId) : undefined
  return poi ? dungeonName(poi) : 'the boss'
}

function add(lines: LogLine[], line: LogLine): LogLine[] {
  if (lines.some((l) => l.id === line.id)) return lines
  return [line, ...lines].slice(0, LOG_LIMIT)
}

/**
 * Adds the line one live message makes, if any. `snapshot` is the venue as it was before the
 * message, which still holds the round an answer belongs to.
 */
export function applyLogMessage(lines: LogLine[], message: ServerMessage, snapshot: DisplaySnapshot | null): LogLine[] {
  if (message.type === 'feed.event') return add(lines, feedLine(message.data))
  if (message.type !== 'answer.result' || !snapshot) return lines

  const result = message.data
  const who = result.fighter.username
  const boss = bossOfRound(snapshot, result.roundId)
  const id = `answer:${result.roundId}:${result.playerId}:${result.seq}`
  let line: LogLine
  if (result.outcome === 'correct') {
    line = result.crit
      ? { id, at: message.at, tone: 'crit', text: `${who} lands a critical hit on ${boss}: -${result.bossDamage}` }
      : { id, at: message.at, tone: 'hit', text: `${who} hits ${boss}: -${result.bossDamage}` }
  } else {
    const why = result.outcome === 'missed' ? 'too slow' : 'wrong answer'
    line = { id, at: message.at, tone: 'hurt', text: `${boss} strikes ${who} (${why}): -${result.playerDamage} HP` }
  }
  if (result.fighter.status === 'won') {
    lines = add(lines, line)
    return add(lines, { id: id + ':won', at: message.at, tone: 'win', text: `${who} defeated ${boss}!` })
  }
  return add(lines, line)
}
