import type { MockQuestion } from '../../api/mock/content.ts'
import type { QuestionPool } from '../../types/index.ts'

// The server's own question files, one per boss; those starting with `_` are examples.
const files = import.meta.glob<QuestionPool>(['../../../../backend/data/questions/*.json', '!**/_*.json'], {
  eager: true,
  import: 'default',
})

/** The questions of each boss, by boss id, as the mock server takes them. */
export const POOLS: Record<string, MockQuestion[]> = Object.fromEntries(
  Object.values(files).map((pool) => [
    pool.bossId,
    pool.questions.map(({ difficulty, prompt, code, answer, wrong }) => ({
      difficulty: difficulty as MockQuestion['difficulty'],
      prompt,
      code: code ?? null,
      answer,
      wrong,
    })),
  ]),
)
