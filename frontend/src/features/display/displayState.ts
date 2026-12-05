import type { AnswerResult, DisplaySnapshot, Fighter, Round, ServerMessage, UnixMs } from '../../types'

/** How many feed events the display keeps. */
export const FEED_LIMIT = 30
/** How many answers it keeps for effects. */
const ANSWER_LIMIT = 20

/** What the venue display knows. */
export interface DisplayState {
  snapshot: DisplaySnapshot
  /** Server time minus local time, in milliseconds. */
  clockOffsetMs: number
  /** Rounds that ended since the snapshot, newest first, so the live view can show how a fight ended. */
  ended: Round[]
  /** The latest answers, newest first, for hit and crit effects. */
  answers: AnswerResult[]
}

/**
 * Applies one server message. A display gets a fresh `display.snapshot` when
 * the map, leaderboard or stats change, and the live messages of every round in
 * between. Returns null until the first snapshot arrives.
 */
export function applyDisplayMessage(
  state: DisplayState | null,
  message: ServerMessage,
  receivedAt: UnixMs,
): DisplayState | null {
  if (message.type === 'display.snapshot') {
    return {
      snapshot: message.data,
      clockOffsetMs: message.data.serverTime - receivedAt,
      ended: state?.ended ?? [],
      answers: state?.answers ?? [],
    }
  }
  if (!state) return null

  const next: DisplayState = { ...state, clockOffsetMs: message.at - receivedAt }
  const { snapshot } = state
  switch (message.type) {
    case 'round.updated':
      return applyRound(next, message.data)
    case 'question': {
      const { roundId, playerId } = message.data
      const others = snapshot.questions.filter((q) => q.roundId !== roundId || q.playerId !== playerId)
      return { ...next, snapshot: { ...snapshot, questions: [...others, message.data] } }
    }
    case 'answer.result': {
      const result = message.data
      const rounds = snapshot.rounds.map((round) =>
        round.id === result.roundId ? replaceFighter(round, result.fighter) : round,
      )
      return {
        ...next,
        snapshot: { ...snapshot, rounds },
        answers: [result, ...state.answers].slice(0, ANSWER_LIMIT),
      }
    }
    case 'flag.captured': {
      const pois = snapshot.pois.map((poi) => (poi.id === message.data.id ? message.data : poi))
      return { ...next, snapshot: { ...snapshot, pois } }
    }
    case 'feed.event': {
      if (snapshot.feed.some((event) => event.id === message.data.id)) return next
      const feed = [message.data, ...snapshot.feed].slice(0, FEED_LIMIT)
      return { ...next, snapshot: { ...snapshot, feed } }
    }
    case 'game.updated':
      return { ...next, snapshot: { ...snapshot, game: message.data } }
    default:
      return next
  }
}

function replaceFighter(round: Round, fighter: Fighter): Round {
  return { ...round, fighters: round.fighters.map((f) => (f.playerId === fighter.playerId ? fighter : f)) }
}

function applyRound(state: DisplayState, round: Round): DisplayState {
  const { snapshot } = state
  const others = snapshot.rounds.filter((r) => r.id !== round.id)
  if (round.status !== 'ended') {
    return { ...state, snapshot: { ...snapshot, rounds: [...others, round] } }
  }
  return {
    ...state,
    snapshot: {
      ...snapshot,
      rounds: others,
      questions: snapshot.questions.filter((q) => q.roundId !== round.id),
    },
    ended: [round, ...state.ended.filter((r) => r.id !== round.id)].slice(0, 5),
  }
}

/** How long a finished fight stays on the live view. */
export const ENDED_SHOWN_MS = 8_000

/** Fighters still in a round. */
export function activeFighters(round: Round): Fighter[] {
  return round.fighters.filter((f) => f.status === 'fighting' || f.status === 'waiting')
}

/**
 * The fight to stream. The server's choice wins when it names a live round.
 * Otherwise the running round with the most fighters still in, then the oldest;
 * then a forming round; then a round that has just ended.
 */
export function pickFeaturedRound(state: DisplayState, serverNow: UnixMs): Round | null {
  const { rounds, featuredRoundId } = state.snapshot
  const chosen = rounds.find((r) => r.id === featuredRoundId)
  if (chosen) return chosen

  const byInterest = (a: Round, b: Round) =>
    activeFighters(b).length - activeFighters(a).length || a.startsAt - b.startsAt
  const running = rounds.filter((r) => r.status === 'running').sort(byInterest)
  if (running.length > 0) return running[0]
  const forming = rounds.filter((r) => r.status === 'forming').sort(byInterest)
  if (forming.length > 0) return forming[0]

  const last = state.ended[0]
  if (last && last.endedAt !== null && serverNow - last.endedAt < ENDED_SHOWN_MS) return last
  return null
}

/** The question the fighter furthest along is on, for spectators to read along. */
export function leadingQuestion(state: DisplayState, roundId: string) {
  const questions = state.snapshot.questions.filter((q) => q.roundId === roundId)
  if (questions.length === 0) return null
  return questions.reduce((best, q) => (q.question.seq > best.question.seq ? q : best))
}
