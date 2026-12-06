import type { Question } from '../../types/index.ts'
import { timeFraction } from './feedback.ts'

/** The time left for the open question, as a bar that empties. Between questions it is an empty bar. */
export function QuestionTimer({ question, now }: { question: Question | null; now: number }) {
  if (!question) return <div className="battle-timer" aria-hidden="true" />

  const fraction = timeFraction(question, now)
  const seconds = Math.ceil(Math.max(0, question.deadlineAt - now) / 1000)

  return (
    <div className="battle-timer" role="timer" aria-label={`${seconds} seconds left`} data-urgent={fraction < 0.3}>
      <div className="battle-timer__fill" style={{ width: `${fraction * 100}%` }} />
    </div>
  )
}
