import { describe, expect, it } from 'vitest'
import type { FeedEvent, Round, ServerMessage } from '../../types'
import { applyDisplayMessage, type DisplayState, ENDED_SHOWN_MS, leadingQuestion, pickFeaturedRound } from './displayState.ts'
import { createDisplaySim } from './mockDisplay.ts'

const T0 = 1_765_000_000_000

function start(): DisplayState {
  const snapshot = createDisplaySim(1, T0).snapshot(T0)
  return applyDisplayMessage(null, { type: 'display.snapshot', at: T0, data: snapshot }, T0 - 1000)!
}

function round(id: string, status: Round['status'], fighting: number, startsAt = T0): Round {
  return {
    id,
    poiId: 'idea-lab',
    bossId: 'intellij-idea',
    status,
    createdAt: startsAt - 10_000,
    startsAt,
    endedAt: status === 'ended' ? T0 : null,
    endReason: status === 'ended' ? 'boss_killed' : null,
    cancelReason: null,
    maxFighters: 5,
    fighters: Array.from({ length: fighting }, (_, i) => ({
      playerId: `p${i}`,
      username: `player${i}`,
      status: status === 'running' ? ('fighting' as const) : ('waiting' as const),
      health: 100,
      maxHealth: 100,
      bossHealth: 130,
      bossMaxHealth: 130,
      stacks: 0,
      timeMs: null,
    })),
  }
}

const apply = (state: DisplayState, message: ServerMessage) => applyDisplayMessage(state, message, T0)!

describe('applyDisplayMessage', () => {
  it('waits for a snapshot and takes the clock offset from it', () => {
    expect(applyDisplayMessage(null, { type: 'ping', at: T0, data: {} }, T0)).toBeNull()
    expect(start().clockOffsetMs).toBe(1000)
  })

  it('adds and replaces rounds, and moves ended ones aside', () => {
    let state = apply(start(), { type: 'round.updated', at: T0, data: round('r1', 'forming', 1) })
    state = apply(state, { type: 'round.updated', at: T0, data: round('r1', 'running', 2) })
    expect(state.snapshot.rounds).toHaveLength(1)
    expect(state.snapshot.rounds[0].fighters).toHaveLength(2)

    state = apply(state, { type: 'round.updated', at: T0, data: round('r1', 'ended', 2) })
    expect(state.snapshot.rounds).toHaveLength(0)
    expect(state.ended[0].id).toBe('r1')
  })

  it('keeps one open question per fighter and drops them when the round ends', () => {
    const question = (seq: number) => ({
      roundId: 'r1',
      playerId: 'p0',
      question: { seq, difficulty: 1, prompt: 'Q', code: null, choices: ['a', 'b'], askedAt: T0, deadlineAt: T0 + 8000 },
    })
    let state = apply(start(), { type: 'round.updated', at: T0, data: round('r1', 'running', 1) })
    state = apply(state, { type: 'question', at: T0, data: question(1) })
    state = apply(state, { type: 'question', at: T0, data: question(2) })
    expect(state.snapshot.questions).toHaveLength(1)
    expect(leadingQuestion(state, 'r1')?.question.seq).toBe(2)

    state = apply(state, { type: 'round.updated', at: T0, data: round('r1', 'ended', 1) })
    expect(state.snapshot.questions).toHaveLength(0)
  })

  it('updates a fighter from an answer and remembers the answer', () => {
    const running = round('r1', 'running', 1)
    let state = apply(start(), { type: 'round.updated', at: T0, data: running })
    const fighter = { ...running.fighters[0], bossHealth: 115, stacks: 3 }
    state = apply(state, {
      type: 'answer.result',
      at: T0,
      data: { roundId: 'r1', playerId: 'p0', seq: 1, outcome: 'correct', choice: 0, correctChoice: 0, bossDamage: 15, playerDamage: 0, crit: true, fighter },
    })
    expect(state.snapshot.rounds[0].fighters[0].bossHealth).toBe(115)
    expect(state.answers[0].crit).toBe(true)
  })

  it('adds feed events once, newest first', () => {
    const event: FeedEvent = { id: 'new', at: T0, kind: 'flag_captured', message: 'ana captured', poiId: null, username: 'ana' }
    let state = apply(start(), { type: 'feed.event', at: T0, data: event })
    state = apply(state, { type: 'feed.event', at: T0, data: event })
    expect(state.snapshot.feed.filter((e) => e.id === 'new')).toHaveLength(1)
    expect(state.snapshot.feed[0].id).toBe('new')
  })

  it('replaces a captured POI and the game', () => {
    const state = start()
    const poi = { ...state.snapshot.pois[1], holder: { playerId: 'p', username: 'ana', timeMs: 1, capturedAt: T0, passivePointsPerMinute: 10 } }
    const next = apply(apply(state, { type: 'flag.captured', at: T0, data: poi }), {
      type: 'game.updated',
      at: T0,
      data: { ...state.snapshot.game, status: 'paused' },
    })
    expect(next.snapshot.pois[1].holder?.username).toBe('ana')
    expect(next.snapshot.game.status).toBe('paused')
  })

  it('keeps ended rounds and answers across a new snapshot', () => {
    let state = apply(start(), { type: 'round.updated', at: T0, data: round('r1', 'ended', 1) })
    state = apply(state, { type: 'display.snapshot', at: T0, data: state.snapshot })
    expect(state.ended).toHaveLength(1)
  })
})

describe('pickFeaturedRound', () => {
  const withRounds = (rounds: Round[], featuredRoundId: string | null = null): DisplayState => {
    const state = start()
    return { ...state, snapshot: { ...state.snapshot, rounds, featuredRoundId } }
  }

  it('follows the server when it names a live round', () => {
    expect(pickFeaturedRound(withRounds([round('a', 'running', 3), round('b', 'running', 1)], 'b'), T0)?.id).toBe('b')
  })

  it('prefers running rounds with more fighters, then the oldest', () => {
    expect(pickFeaturedRound(withRounds([round('a', 'running', 1), round('b', 'running', 3)]), T0)?.id).toBe('b')
    const older = round('old', 'running', 2, T0 - 5000)
    expect(pickFeaturedRound(withRounds([round('new', 'running', 2), older]), T0)?.id).toBe('old')
    expect(pickFeaturedRound(withRounds([round('f', 'forming', 4), round('r', 'running', 1)]), T0)?.id).toBe('r')
  })

  it('shows a forming round, then a just-ended one for a while', () => {
    expect(pickFeaturedRound(withRounds([round('f', 'forming', 1)]), T0)?.id).toBe('f')
    const ended = { ...withRounds([]), ended: [round('e', 'ended', 1)] }
    expect(pickFeaturedRound(ended, T0 + 1000)?.id).toBe('e')
    expect(pickFeaturedRound(ended, T0 + ENDED_SHOWN_MS)).toBeNull()
  })
})
