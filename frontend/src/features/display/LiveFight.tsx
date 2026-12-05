import { useEffect, useRef } from 'react'
import { ParticleCanvas, type ParticleCanvasHandle } from '../../components/particles/index.ts'
import { HealthBar, Icon, type IconName } from '../../components/ui/index.ts'
import type { AnswerResult, Fighter, Round, RoundQuestion, UnixMs } from '../../types'
import { BossSprite } from './BossSprite.tsx'
import { fightClock, resultText } from './fight.ts'
import './liveFight.css'

export interface LiveFightProps {
  /** The streamed round, or null when no fight is on. */
  round: Round | null
  bossName: string
  placeName: string
  /** The open question of the fighter furthest along. */
  question: RoundQuestion | null
  /** The latest answers of every round, newest first. */
  answers: AnswerResult[]
  serverNow: UnixMs
  /** Size of the boss sprite; 1 draws its frames at their own size. */
  spriteScale?: number
}

const STATUS_ICONS: Partial<Record<Fighter['status'], IconName>> = {
  died: 'skull',
  left: 'leave',
  won: 'trophy',
  beaten: 'cross',
}

/** One fight, streamed for the people near the booth. */
export function LiveFight({ round, bossName, placeName, question, answers, serverNow, spriteScale = 1 }: LiveFightProps) {
  const particles = useRef<ParticleCanvasHandle>(null)
  const latest = round ? answers.find((a) => a.roundId === round.id) : undefined
  const latestKey = latest ? `${latest.playerId}:${latest.seq}` : undefined

  const played = useRef<string | undefined>(undefined)

  // Each new answer of the streamed round plays one effect.
  useEffect(() => {
    if (!latest || played.current === latestKey) return
    played.current = latestKey
    if (latest.outcome === 'correct') particles.current?.burst(latest.crit ? 'crit' : 'hit')
    else particles.current?.burst('damage')
  })

  if (!round) {
    return (
      <div className="bb-fight bb-fight--empty">
        <p>
          <Icon name="sword" size={48} />
          <br />
          No fight right now. Find a boss and scan its QR code!
        </p>
      </div>
    )
  }

  const hit = latest?.outcome === 'correct' ? latestKey : undefined
  const bossDead = round.fighters.some((f) => f.status === 'won')

  return (
    <div className="bb-fight">
      <ParticleCanvas ref={particles} />
      <div className="bb-fight__head">
        <h2 className="bb-fight__title">
          {bossName} <small>at {placeName}</small>
        </h2>
        <span className="bb-fight__clock">{fightClock(round, serverNow)}</span>
      </div>

      <BossSprite bossId={round.bossId} name={bossName} hitKey={hit} dead={bossDead} scale={spriteScale} />

      <ul className="bb-fight__fighters">
        {round.fighters.map((fighter) => (
          <li key={fighter.playerId} className="bb-fight__fighter" data-status={fighter.status}>
            <span className="bb-fight__name">
              {STATUS_ICONS[fighter.status] && <Icon name={STATUS_ICONS[fighter.status]!} label={fighter.status} />}
              {fighter.username}
              {fighter.stacks > 0 && (
                <span className="bb-fight__stacks">
                  <Icon name="flame" size={18} label="stacks" />
                  {fighter.stacks}
                </span>
              )}
            </span>
            <HealthBar label="Player" value={fighter.health} max={fighter.maxHealth} />
            <HealthBar label={bossName} value={fighter.bossHealth} max={fighter.bossMaxHealth} side="boss" />
          </li>
        ))}
      </ul>

      {round.status === 'running' && question && (
        <div className="bb-fight__question">
          <p className="bb-fight__prompt">
            Q{question.question.seq}: {question.question.prompt}
          </p>
          {question.question.code && <pre className="bb-fight__code">{question.question.code}</pre>}
          <ol className="bb-fight__choices">
            {question.question.choices.map((choice, i) => (
              <li key={i}>{choice}</li>
            ))}
          </ol>
        </div>
      )}

      {round.status === 'ended' && <p className="bb-fight__result">{resultText(round)}</p>}
    </div>
  )
}
