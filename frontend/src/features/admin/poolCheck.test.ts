import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkPool, checkPoolText } from './poolCheck.ts'

const sampleText = readFileSync(new URL('../../../../backend/data/questions/_sample.json', import.meta.url), 'utf8')

describe('checkPool', () => {
  it('accepts the sample pool and fills absent fields with null', () => {
    const { pool, problems, counts } = checkPoolText(sampleText)
    expect(problems).toEqual([])
    expect(counts).toEqual([1, 1, 1])
    expect(pool?.bossId).toBe('sample')
    expect(pool?.questions[1].code).toBeNull()
  })

  it('names the boss mismatch when replacing another pool', () => {
    expect(checkPoolText(sampleText, 'clion').problems).toEqual(['bossId is "sample", but this is the pool of "clion"'])
  })

  it('reports broken JSON', () => {
    expect(checkPoolText('{').problems[0]).toMatch(/^Not valid JSON/)
    expect(checkPool([]).problems).toEqual(['The file must hold one JSON object'])
  })

  it('lists every broken rule', () => {
    const { pool, problems } = checkPool({
      bossId: 'Bad Id',
      bossName: '',
      extra: 1,
      questions: [
        { id: 'x-1', difficulty: 4, topic: 'trivia', prompt: '', code: '', answer: 'a', wrong: ['a', ''], hint: 'no' },
      ],
    })
    expect(pool).toBeNull()
    expect(problems).toEqual([
      'Unknown field "extra"',
      'bossId must be lower case letters, digits and single hyphens',
      'bossName must not be empty',
      'Question 1 (x-1): unknown field "hint"',
      'Question 1 (x-1): id must start with "Bad Id-"',
      'Question 1 (x-1): difficulty must be 1, 2 or 3',
      'Question 1 (x-1): topic must be "language" or "ide"',
      'Question 1 (x-1): prompt must not be empty',
      'Question 1 (x-1): leave code out rather than empty',
      'Question 1 (x-1): choice "a" appears twice',
      'Question 1 (x-1): a wrong answer is empty',
      'No question has difficulty 1',
      'No question has difficulty 2',
      'No question has difficulty 3',
    ])
  })

  it('catches repeated ids and too many wrong answers', () => {
    const q = { id: 'b-1', difficulty: 1, prompt: 'p', answer: 'a', wrong: ['b', 'c', 'd', 'e'] }
    const { problems } = checkPool({ bossId: 'b', bossName: 'B', questions: [q, q] })
    expect(problems).toContain('Question 1 (b-1): wrong must hold 1 to 3 answers')
    expect(problems).toContain('Question 2 (b-1): id is used twice')
  })
})
