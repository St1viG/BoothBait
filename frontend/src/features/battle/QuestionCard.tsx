import { Button } from '../../components/ui/index.ts'
import { useTickSound } from '../../hooks/useSound.ts'
import type { Question } from '../../types/index.ts'
import { timeFraction } from './feedback.ts'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export interface QuestionCardProps {
  question: Question
  /** The server's clock now. */
  now: number
  /** The index the player has tapped on this question, if any. */
  chosen: number | null
  onChoose(index: number): void
}

/** A question with its code, a timer and one big button per choice. */
export function QuestionCard({ question, now, chosen, onChoose }: QuestionCardProps) {
  const fraction = timeFraction(question, now)
  const seconds = Math.ceil(Math.max(0, question.deadlineAt - now) / 1000)
  const urgent = fraction < 0.3
  // A tick a second for the last three, while the player has not answered. The timer bar says the same.
  useTickSound(seconds, 3, chosen === null, question.seq)

  return (
    <section className="battle-question" aria-label={`Question ${question.seq}`}>
      <div
        className="battle-question__timer"
        role="timer"
        aria-label={`${seconds} seconds left`}
        data-urgent={urgent}
      >
        <div className="battle-question__timer-fill" style={{ width: `${fraction * 100}%` }} />
      </div>
      <p className="battle-question__prompt">{question.prompt}</p>
      {question.code && (
        <pre className="battle-question__code">
          <code>{question.code}</code>
        </pre>
      )}
      <div className="battle-question__choices">
        {question.choices.map((choice, index) => (
          <Button
            key={index}
            variant={chosen === index ? 'primary' : 'secondary'}
            block
            disabled={chosen !== null || fraction === 0}
            aria-pressed={chosen === index}
            onClick={() => onChoose(index)}
          >
            <span className="battle-question__letter">{LETTERS[index] ?? index + 1}</span>
            <span className="battle-question__choice">{choice}</span>
          </Button>
        ))}
      </div>
    </section>
  )
}
