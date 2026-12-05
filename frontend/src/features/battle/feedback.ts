import type { AnswerResult, Question } from '../../types/index.ts'

export interface Feedback {
  text: string
  tone: 'good' | 'bad'
}

/** One line about the last answer, shown while the next question is already open. */
export function answerFeedback(result: AnswerResult): Feedback {
  switch (result.outcome) {
    case 'correct':
      return {
        text: result.crit ? `Critical hit! Boss −${result.bossDamage}` : `Correct! Boss −${result.bossDamage}`,
        tone: 'good',
      }
    case 'wrong':
      return { text: `Wrong! You −${result.playerDamage}`, tone: 'bad' }
    case 'missed':
      return { text: `Too slow! You −${result.playerDamage}`, tone: 'bad' }
  }
}

/** How much of the question's time is left, from 1 down to 0. */
export function timeFraction(question: Question, now: number): number {
  const total = question.deadlineAt - question.askedAt
  if (total <= 0) return 0
  return Math.min(1, Math.max(0, (question.deadlineAt - now) / total))
}

/** What leaving costs, in words that do not need the number: it is set by the organizers. */
export const LEAVE_WARNING =
  'Leaving counts as losing: you lose the same points as if the boss had killed you, and you cannot fight here again for a while.'
