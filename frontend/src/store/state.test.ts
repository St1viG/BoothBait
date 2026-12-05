import { describe, expect, it } from 'vitest'
import type { ServerMessage } from '../types/index.ts'
import { answerResult, fighter, fightResult, game, poi, profile, question, round, scanResult, snapshot } from './fixtures.ts'
import { type GameState, initialState, isInRound, reduce } from './state.ts'

function fresh(): GameState {
  return initialState({ token: 'tok', ackedRoundId: null, hint: null })
}

function message(type: ServerMessage['type'], data: unknown, at = 10_000): ServerMessage {
  return { type, at, data } as ServerMessage
}

function send(state: GameState, ...messages: ServerMessage[]): GameState {
  return messages.reduce((current, next) => reduce(current, { type: 'message', message: next, receivedAt: 10_000 }), state)
}

/** A player in a running fight, with a question open. */
function fighting(): GameState {
  return send(
    reduce(fresh(), { type: 'snapshot', snapshot: snapshot(), receivedAt: 10_000 }),
    message('round.updated', round()),
    message('question', { roundId: 'r1', playerId: 'p1', question: question() }),
  )
}

describe('start', () => {
  it('is ready at once without a token, and loading with one', () => {
    expect(initialState({ token: null, ackedRoundId: null, hint: null }).boot).toBe('ready')
    expect(fresh().boot).toBe('loading')
  })

  it('goes offline only while it is still loading', () => {
    expect(reduce(fresh(), { type: 'offline' }).boot).toBe('offline')
    const ready = reduce(fresh(), { type: 'snapshot', snapshot: snapshot(), receivedAt: 0 })
    expect(reduce(ready, { type: 'offline' }).boot).toBe('ready')
    expect(reduce(reduce(fresh(), { type: 'offline' }), { type: 'loading' }).boot).toBe('loading')
  })
})

describe('snapshot', () => {
  it('replaces what the app knows and marks it ready', () => {
    const state = reduce(fresh(), {
      type: 'snapshot',
      snapshot: snapshot({ cooldowns: [{ poiId: 'x', poiName: 'X', endsAt: 5 }] }),
      receivedAt: 10_000,
    })
    expect(state).toMatchObject({ boot: 'ready', game, profile, cooldowns: [{ poiId: 'x' }] })
  })

  it('shows a result the player has not seen, once', () => {
    const lastResult = fightResult()
    const shown = reduce(fresh(), { type: 'snapshot', snapshot: snapshot({ lastResult }), receivedAt: 0 })
    expect(shown.result).toEqual(lastResult)

    const seen = reduce(shown, { type: 'acknowledge' })
    const again = reduce(seen, { type: 'snapshot', snapshot: snapshot({ lastResult }), receivedAt: 0 })
    expect(again.result).toBeNull()
  })

  it('does not show an acknowledged result after a reload', () => {
    const state = reduce(initialState({ token: 'tok', ackedRoundId: 'r1', hint: null }), {
      type: 'snapshot',
      snapshot: snapshot({ lastResult: fightResult() }),
      receivedAt: 0,
    })
    expect(state.result).toBeNull()
  })

  it('restores a fight in progress, with its question', () => {
    const state = reduce(fresh(), {
      type: 'snapshot',
      snapshot: snapshot({ round: round(), question: question(3) }),
      receivedAt: 0,
    })
    expect(state.round?.id).toBe('r1')
    expect(state.question?.seq).toBe(3)
    expect(state.hint).toEqual({ roundId: 'r1', poiId: 'pycharm-hall', bossId: 'pycharm' })
  })

  it('does not hold on to a round the player is out of', () => {
    const out = round({ fighters: [fighter({ status: 'died' })] })
    const state = reduce(fresh(), { type: 'snapshot', snapshot: snapshot({ round: out }), receivedAt: 0 })
    expect(state.round).toBeNull()
    expect(state.hint).toBeNull()
  })

  it('keeps a result that is showing when the snapshot has no newer one', () => {
    const shown = reduce(fighting(), { type: 'fightEnded', result: fightResult() })
    const state = reduce(shown, { type: 'snapshot', snapshot: snapshot(), receivedAt: 0 })
    expect(state.result?.roundId).toBe('r1')
  })
})

describe('clock', () => {
  it('learns how far the phone is from the server', () => {
    const state = reduce(fresh(), { type: 'snapshot', snapshot: snapshot({ serverTime: 15_000 }), receivedAt: 10_000 })
    expect(state.clockOffsetMs).toBe(5_000)
  })

  it('trusts the sample with the least delay', () => {
    let state = reduce(fresh(), { type: 'snapshot', snapshot: snapshot({ serverTime: 15_000 }), receivedAt: 10_000 })
    // This one took 300 ms to arrive, so it looks like a smaller offset.
    state = reduce(state, { type: 'message', message: message('ping', {}, 20_000), receivedAt: 15_300 })
    expect(state.clockOffsetMs).toBe(5_000)
  })
})

describe('scan', () => {
  it('keeps a refusal with its code', () => {
    const result = scanResult({ outcome: 'round_running', round: null })
    const state = reduce(fresh(), { type: 'scanned', code: 'abc', result, receivedAt: 10_000 })
    expect(state.scan).toEqual({ code: 'abc', result })
    expect(state.round).toBeNull()
  })

  it('puts the player in the round they joined', () => {
    const state = reduce(fresh(), { type: 'scanned', code: 'abc', result: scanResult(), receivedAt: 10_000 })
    expect(state.round?.status).toBe('forming')
    expect(state.hint?.roundId).toBe('r1')
  })

  it('counts a new fight as having seen the last result', () => {
    const shown = reduce(fresh(), { type: 'snapshot', snapshot: snapshot({ lastResult: fightResult({ roundId: 'old' }) }), receivedAt: 0 })
    const state = reduce(shown, { type: 'scanned', code: 'abc', result: scanResult(), receivedAt: 0 })
    expect(state.result).toBeNull()
    expect(state.ackedRoundId).toBe('old')
  })

  it('remembers a cooldown the server just refused with', () => {
    const result = scanResult({ outcome: 'cooldown', round: null, retryAt: 99_000 })
    const state = reduce(fresh(), { type: 'scanned', code: 'abc', result, receivedAt: 0 })
    expect(state.cooldowns).toEqual([{ poiId: 'pycharm-hall', poiName: 'Main hall', endsAt: 99_000 }])
  })

  it('logs in after registering, with the booth scan', () => {
    const response = { token: 'new', profile, scan: scanResult() }
    const state = reduce(initialState({ token: null, ackedRoundId: null, hint: null }), {
      type: 'registered',
      response,
      code: 'booth',
      receivedAt: 10_000,
    })
    expect(state).toMatchObject({ token: 'new', boot: 'ready', profile, scan: { code: 'booth' } })
    expect(state.round?.id).toBe('r1')
  })
})

describe('a fight', () => {
  it('follows rounds, questions and answers', () => {
    const state = fighting()
    expect(isInRound(state.round, 'p1')).toBe(true)
    expect(state.question?.seq).toBe(1)

    const answered = send(state, message('answer.result', answerResult()))
    expect(answered.question).toBeNull()
    expect(answered.round?.fighters[0]).toMatchObject({ bossHealth: 120, stacks: 1 })
    expect(answered.lastAnswer?.outcome).toBe('correct')
  })

  it('counts an answer once when it arrives by both routes', () => {
    const once = send(fighting(), message('answer.result', answerResult()))
    const twice = reduce(once, { type: 'answered', result: answerResult() })
    expect(twice).toBe(once)
  })

  it('does not drop the next question because the last answer arrives after it', () => {
    const state = send(
      fighting(),
      message('question', { roundId: 'r1', playerId: 'p1', question: question(2) }),
      message('answer.result', answerResult({ seq: 1 })),
    )
    expect(state.question?.seq).toBe(2)
  })

  it('ignores other players', () => {
    const state = send(
      fighting(),
      message('question', { roundId: 'r1', playerId: 'p2', question: question(9) }),
      message('answer.result', answerResult({ playerId: 'p2', seq: 1 })),
    )
    expect(state.question?.seq).toBe(1)
    expect(state.lastAnswer).toBeNull()
  })

  it('ignores another fight at the same POI', () => {
    const state = send(fighting(), message('round.updated', round({ id: 'other', fighters: [fighter({ playerId: 'p2' })] })))
    expect(state.round?.id).toBe('r1')
  })

  it('shows the result, updates the score and starts the cooldown', () => {
    const state = send(fighting(), message('fight.result', fightResult({ outcome: 'died', capture: null, pointsDelta: -50, score: -50 })))
    expect(state.result?.outcome).toBe('died')
    expect(state.question).toBeNull()
    expect(state.profile).toMatchObject({ score: -50, needsEmail: true })
    expect(state.cooldowns[0]).toMatchObject({ poiId: 'pycharm-hall', endsAt: 900_000 })
    expect(state.hint).toBeNull()
  })

  it('does not ask for an email twice, or of someone who gave one', () => {
    const given = { ...profile, emailStatus: 'unverified' as const }
    const state = send(
      reduce(fresh(), { type: 'snapshot', snapshot: snapshot({ profile: given }), receivedAt: 0 }),
      message('fight.result', fightResult()),
    )
    expect(state.profile?.needsEmail).toBe(false)
  })

  it('does not show a result again after it was seen', () => {
    const seen = reduce(send(fighting(), message('fight.result', fightResult())), { type: 'acknowledge' })
    expect(seen).toMatchObject({ result: null, round: null, ackedRoundId: 'r1' })
    // The leave request and the message both carry the result.
    expect(reduce(seen, { type: 'fightEnded', result: fightResult() })).toBe(seen)
    expect(send(seen, message('round.updated', round({ status: 'ended', fighters: [fighter({ status: 'won' })] }))).round).toBeNull()
  })

  it('shows a cancelled fight without points or cooldown', () => {
    const result = fightResult({ outcome: 'cancelled', capture: null, cancelReason: 'pause', pointsDelta: 0, cooldownEndsAt: null, timeMs: null })
    const state = send(fighting(), message('fight.result', result))
    expect(state.result?.cancelReason).toBe('pause')
    expect(state.cooldowns).toEqual([])
  })
})

describe('the rest of the world', () => {
  it('tracks the flags the player holds', () => {
    const mine = { ...poi, holder: { playerId: 'p1', username: 'ana', timeMs: 40_000, capturedAt: 1, passivePointsPerMinute: 10 } }
    const withFlag = send(fighting(), message('flag.captured', mine))
    expect(withFlag.profile?.flags.map((flag) => flag.id)).toEqual(['pycharm-hall'])

    const lost = send(withFlag, message('flag.captured', { ...mine, holder: { ...mine.holder, playerId: 'p2' } }))
    expect(lost.profile?.flags).toEqual([])
  })

  it('clears flags and cooldowns at a reset', () => {
    const withCooldown = reduce(fresh(), {
      type: 'snapshot',
      snapshot: snapshot({ cooldowns: [{ poiId: 'x', poiName: 'X', endsAt: 5 }] }),
      receivedAt: 0,
    })
    const state = send(withCooldown, message('game.reset', { kind: 'flag_reset' }))
    expect(state.cooldowns).toEqual([])
  })

  it('follows the game', () => {
    const paused = { ...game, status: 'paused' as const, pauseKind: 'manual' as const }
    expect(send(fighting(), message('game.updated', paused)).game?.status).toBe('paused')
  })

  it('forgets everything on sign out', () => {
    const state = reduce(fighting(), { type: 'signedOut' })
    expect(state).toMatchObject({ token: null, profile: null, round: null, boot: 'ready' })
  })
})

describe('answers that arrive out of order', () => {
  it('ignores a snapshot taken before the question that is already open', () => {
    const before = snapshot({ serverTime: 10_000, round: round(), question: question(1) })
    const state = send(
      fighting(),
      message('answer.result', answerResult({ seq: 1 }), 11_000),
      message('question', { roundId: 'r1', playerId: 'p1', question: question(2) }, 11_001),
    )
    const late = reduce(state, { type: 'snapshot', snapshot: before, receivedAt: 11_500 })
    expect(late.question?.seq).toBe(2)
    expect(late.round?.fighters[0].bossHealth).toBe(state.round?.fighters[0].bossHealth)
  })

  it('does not bring a fight back from a snapshot taken before it ended', () => {
    const ended = send(fighting(), message('fight.result', fightResult({ outcome: 'died' }), 12_000))
    const late = reduce(ended, {
      type: 'snapshot',
      snapshot: snapshot({ serverTime: 11_000, round: round(), question: question(3) }),
      receivedAt: 12_500,
    })
    expect(late.result?.outcome).toBe('died')
    expect(late.round).toBe(ended.round)
    expect(late.question).toBeNull()
  })

  it('does not bring a fight back after the player has seen its result', () => {
    const seen = reduce(send(fighting(), message('fight.result', fightResult(), 12_000)), { type: 'acknowledge' })
    const late = reduce(seen, {
      type: 'snapshot',
      snapshot: snapshot({ serverTime: 11_000, round: round(), question: question(3) }),
      receivedAt: 12_500,
    })
    expect(late.round).toBeNull()
    expect(late.result).toBeNull()
  })

  it('still marks the app ready when the first snapshot is old', () => {
    const state = reduce(fresh(), { type: 'snapshot', snapshot: snapshot({ serverTime: 1 }), receivedAt: 10_000 })
    expect(state).toMatchObject({ boot: 'ready', profile })
  })

  it('does not replace a newer round with the one a scan answered with earlier', () => {
    const newer = round({
      status: 'forming',
      fighters: [fighter({ status: 'waiting' }), fighter({ playerId: 'p2', status: 'waiting' })],
    })
    const state = send(
      reduce(fresh(), { type: 'snapshot', snapshot: snapshot(), receivedAt: 10_000 }),
      message('round.updated', newer, 11_000),
    )
    const late = reduce(state, { type: 'scanned', code: 'x', result: scanResult({ serverTime: 10_500 }), receivedAt: 11_100 })
    expect(late.round?.fighters).toHaveLength(2)
    expect(late.scan?.result.outcome).toBe('joined')
  })

  it('keeps the open question when the player scans the code of their own fight again', () => {
    const state = reduce(fighting(), {
      type: 'scanned',
      code: 'x',
      result: scanResult({ serverTime: 20_000, round: round() }),
      receivedAt: 20_000,
    })
    expect(state.question?.seq).toBe(1)
    expect(state.round?.status).toBe('running')
  })
})
