import { useTickSound } from '../../hooks/useSound.ts'
import type { AnswerOutcome, Question } from '../../types/index.ts'
import { answerState, timeFraction } from './feedback.ts'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

/** The cards lean a little, each its own way, and show their own part of the parchment. */
const TILTS = [-1, 0.8, 0.6, -0.7]
const PAPER = ['-20 -100', '-260 -40', '-120 -420', '-380 -300']
const paperAt = (index: number) => {
  const [x, y] = PAPER[index % PAPER.length]!.split(' ')
  return `calc(${x} * var(--wood-u)) calc(${y} * var(--wood-u))`
}


export interface QuestionCardProps {
  question: Question
  /** The server's clock now. */
  now: number
  /** The index the player has tapped on this question, if any. */
  chosen: number | null
  /** How the server judged this question for the player, once it has. */
  outcome?: AnswerOutcome | null
  onChoose(index: number): void
}

/** A question: the prompt with its code, and the answers two to a row. */
export function QuestionCard({ question, now, chosen, outcome = null, onChoose }: QuestionCardProps) {
  const fraction = timeFraction(question, now)
  const seconds = Math.ceil(Math.max(0, question.deadlineAt - now) / 1000)
  // A tick a second for the last three, while the player has not answered. The timer bar says the same.
  useTickSound(seconds, 3, chosen === null, question.seq)

  return (
    <section className="battle-question" aria-label={`Question ${question.seq}`}>
      <div className="wood-paper wood-scroll battle-question__box">
        <p className="battle-question__prompt">{question.prompt}</p>
        {question.code && (
          <pre className="battle-question__code">
            <code>{question.code}</code>
          </pre>
        )}
      </div>
      <div className="battle-question__choices">
        {question.choices.map((choice, index) => (
          <button
            key={index}
            type="button"
            className="wood-paper battle-answer"
            data-state={answerState(index, chosen, outcome)}
            style={{ transform: `rotate(${TILTS[index % TILTS.length]}deg)`, backgroundPosition: paperAt(index) }}
            disabled={chosen !== null || outcome !== null || fraction === 0}
            aria-pressed={chosen === index}
            onClick={() => onChoose(index)}
          >
            <span className="wood-seal battle-question__letter">{LETTERS[index] ?? index + 1}</span>
            <span className="battle-question__choice">{choice}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
