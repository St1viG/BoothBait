import { describe, expect, it } from 'vitest'
import type { AnswerResult, DisplaySnapshot, FeedEvent, Fighter, POI, Round, ServerMessage } from '../../types/index.ts'
import { applyLogMessage, LOG_LIMIT, logFromSnapshot } from './boothLog.ts'

const venue = {
  pois: [{ id: 'a', name: 'Web café', boss: { id: 'webstorm', name: 'WebStorm' } } as POI],
  rounds: [{ id: 'r1', poiId: 'a', status: 'running' } as Round],
  feed: [{ id: 'e1', at: 5, kind: 'round_started', message: 'Ana challenged WebStorm', poiId: 'a', username: 'Ana' } as FeedEvent],
} as DisplaySnapshot

function answer(extra: Partial<AnswerResult>, fighter: Partial<Fighter> = {}): ServerMessage {
  return {
    type: 'answer.result',
    at: 10,
    data: {
      roundId: 'r1',
      playerId: 'p1',
      seq: 1,
      outcome: 'correct',
      choice: 0,
      correctChoice: null,
      bossDamage: 12,
      playerDamage: 0,
      crit: false,
      fighter: { playerId: 'p1', username: 'Ana', status: 'fighting' } as Fighter,
      ...extra,
      ...(Object.keys(fighter).length > 0 ? { fighter: { playerId: 'p1', username: 'Ana', status: 'fighting', ...fighter } as Fighter } : {}),
    },
  } as ServerMessage
}

describe('battle log', () => {
  it('starts from the snapshot feed', () => {
    expect(logFromSnapshot(venue)).toEqual([{ id: 'e1', at: 5, tone: 'start', text: 'Ana challenged WebStorm' }])
  })

  it('writes hits, critical hits and blows taken with the boss of the spot', () => {
    expect(applyLogMessage([], answer({}), venue)[0]).toMatchObject({ tone: 'hit', text: 'Ana hits Storm Wizard: -12' })
    expect(applyLogMessage([], answer({ crit: true, bossDamage: 30 }), venue)[0]).toMatchObject({ tone: 'crit', text: 'Ana lands a critical hit on Storm Wizard: -30' })
    expect(applyLogMessage([], answer({ outcome: 'wrong', bossDamage: 0, playerDamage: 1 }), venue)[0]).toMatchObject({ tone: 'hurt', text: 'Storm Wizard strikes Ana (wrong answer): -1 HP' })
    expect(applyLogMessage([], answer({ outcome: 'missed', playerDamage: 1 }), venue)[0]?.text).toContain('too slow')
  })

  it('adds a win line for the killing blow', () => {
    const lines = applyLogMessage([], answer({}, { status: 'won' }), venue)
    expect(lines.map((l) => l.tone)).toEqual(['win', 'hit'])
    expect(lines[0]?.text).toBe('Ana defeated Storm Wizard!')
  })

  it('takes feed events once, ignores other messages, and keeps the newest lines', () => {
    const event: ServerMessage = { type: 'feed.event', at: 20, data: { ...venue.feed[0]!, id: 'e2', kind: 'flag_captured', message: 'Ana captured the WebStorm flag' } }
    const once = applyLogMessage([], event, venue)
    expect(applyLogMessage(once, event, venue)).toHaveLength(1)
    expect(once[0]?.tone).toBe('win')
    expect(applyLogMessage(once, { type: 'game.updated', at: 1, data: {} } as ServerMessage, venue)).toBe(once)
    let lines = once
    for (let seq = 0; seq < 30; seq++) lines = applyLogMessage(lines, answer({ seq }), venue)
    expect(lines).toHaveLength(LOG_LIMIT)
    expect(lines[0]?.id).toBe('answer:r1:p1:29')
  })
})
