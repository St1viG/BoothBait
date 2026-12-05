import { expect, type Locator, type Page } from '@playwright/test'
import { questionKey } from './api.ts'

/** The question on screen, `seq` being its number in the round. */
export const question = (page: Page, seq: number): Locator => page.getByRole('region', { name: `Question ${seq}`, exact: true })

export const continueButton = (page: Page): Locator => page.getByRole('button', { name: 'Continue' })

/** The question that is open on the phone, by the number in its name. */
const anyQuestion = (page: Page): Locator => page.getByRole('region', { name: /^Question \d+$/ })

/**
 * Answers the open questions until the fight is over and its result shows.
 * The server never says which choice is right, so the test knows it from the pools:
 * `pick` gets the choices and the right one's index and returns the index to tap.
 */
async function answerUntilResult(page: Page, answers: Map<string, string>, pick: (right: number, count: number) => number): Promise<number> {
  let answered = 0
  const answeredSeq = new Set<string>()
  for (let step = 0; step < 60; step++) {
    // Either a question we have not answered opens or the result takes the screen.
    let open: { name: string; prompt: string; code: string | null; choices: string[] } | null = null
    await expect
      .poll(
        async () => {
          if ((await continueButton(page).count()) > 0) return 'result'
          const region = anyQuestion(page)
          if ((await region.count()) === 0) return 'waiting'
          const name = (await region.getAttribute('aria-label')) ?? ''
          if (answeredSeq.has(name)) return 'waiting'
          const prompt = (await region.locator('.battle-question__prompt').textContent()) ?? ''
          const code = (await region.locator('.battle-question__code').count()) > 0 ? ((await region.locator('.battle-question__code').textContent()) ?? '') : null
          const choices = await region.locator('.battle-question__choice').allTextContents()
          open = { name, prompt, code, choices }
          return 'question'
        },
        { message: 'a question or the result' },
      )
      .not.toBe('waiting')
    if (open === null) return answered
    const { name, prompt, code, choices } = open as { name: string; prompt: string; code: string | null; choices: string[] }
    const right = answers.get(questionKey(prompt, code))
    expect(right, `the pools know the question "${prompt}"`).toBeDefined()
    const rightIndex = choices.indexOf(right!)
    expect(rightIndex, `"${right}" is among the choices ${JSON.stringify(choices)}`).toBeGreaterThanOrEqual(0)
    answeredSeq.add(name)
    await anyQuestion(page).getByRole('button').nth(pick(rightIndex, choices.length)).click()
    answered++
  }
  throw new Error('the fight did not end in 60 questions')
}

/** A perfect fight: every answer right. Ends on the result screen. */
export const winFight = (page: Page, answers: Map<string, string>): Promise<number> => answerUntilResult(page, answers, (right) => right)

/** A hopeless fight: every answer wrong, until the boss wins. Ends on the result screen. */
export const loseFight = (page: Page, answers: Map<string, string>): Promise<number> => answerUntilResult(page, answers, (right, count) => (right + 1) % count)
