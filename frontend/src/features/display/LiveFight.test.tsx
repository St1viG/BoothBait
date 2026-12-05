import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Round, RoundQuestion } from '../../types'
import { LiveFight } from './LiveFight.tsx'

const T0 = 1_765_000_000_000

const round: Round = {
  id: 'r',
  poiId: 'p',
  bossId: 'webstorm',
  status: 'running',
  createdAt: T0 - 15_000,
  startsAt: T0,
  endedAt: null,
  endReason: null,
  cancelReason: null,
  maxFighters: 5,
  fighters: [
    { playerId: 'a', username: 'ana', status: 'fighting', health: 80, maxHealth: 100, bossHealth: 60, bossMaxHealth: 130, stacks: 3, timeMs: null },
    { playerId: 'b', username: 'luka', status: 'died', health: 0, maxHealth: 100, bossHealth: 100, bossMaxHealth: 130, stacks: 0, timeMs: null },
  ],
}

const question: RoundQuestion = {
  roundId: 'r',
  playerId: 'a',
  question: { seq: 4, difficulty: 1, prompt: 'What does this log?', code: 'console.log(typeof null)', choices: ['object', 'null'], askedAt: T0, deadlineAt: T0 + 8000 },
}

function render(props: Partial<Parameters<typeof LiveFight>[0]>) {
  return renderToStaticMarkup(
    <LiveFight round={round} bossName="WebStorm" placeName="Web café" question={question} answers={[]} serverNow={T0 + 12_000} {...props} />,
  )
}

describe('LiveFight', () => {
  it('invites players when no fight is on', () => {
    expect(render({ round: null })).toContain('No fight right now')
  })

  it('shows the boss, every fighter and the open question', () => {
    const html = render({})
    expect(html).toContain('WebStorm')
    expect(html).toContain('0:12')
    expect(html).toContain('ana')
    expect(html).toContain('data-status="died"')
    expect(html).toContain('Q4: What does this log?')
    expect(html).toContain('typeof null')
  })

  it('shows the result instead of a question once the round is over', () => {
    const ended: Round = {
      ...round,
      status: 'ended',
      endedAt: T0 + 20_000,
      endReason: 'boss_killed',
      fighters: [{ ...round.fighters[0], status: 'won', bossHealth: 0, timeMs: 20_000 }],
    }
    const html = render({ round: ended })
    expect(html).toContain('ana killed the boss in 20.0 s!')
    expect(html).not.toContain('Q4')
  })
})
