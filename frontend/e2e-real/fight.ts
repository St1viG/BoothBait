import { expect, type Locator, type Page } from '@playwright/test'
import { questionKey } from './api.ts'

/** The question on screen, `seq` being its number in the round. */
export const question = (page: Page, seq: number): Locator => page.getByRole('region', { name: `Question ${seq}`, exact: true })

/** The button that moves on from a fight result. After a capture it is "To the hub". */
export const continueButton = (page: Page): Locator => page.getByRole('button', { name: /^(Continue|To the hub)$/ })

/** To the player's own page, through the player card of the Hub. */
export async function openProfile(page: Page): Promise<void> {
  await page.goto('/hub')
  await page.getByRole('link', { name: /^My profile/ }).click()
}

/** The question that is open on the phone, by the number in its name. */
const anyQuestion = (page: Page): Locator => page.getByRole('region', { name: /^Question \d+$/ })

interface Screen {
  kind: 'result' | 'question' | 'waiting'
  name: string
  prompt: string
  code: string | null
  choices: string[]
}

/** What the phone shows, read in one go: the screen changes under a test that asks for one thing after another. */
function readScreen(page: Page): Promise<Screen> {
  return page.evaluate((): Screen => {
    const none = { name: '', prompt: '', code: null, choices: [] }
    const done = [...document.querySelectorAll('button')].some((button) => ['Continue', 'To the hub'].includes(button.textContent?.trim() ?? ''))
    if (done) return { kind: 'result', ...none }
    const region = document.querySelector('section.battle-question')
    if (!region) return { kind: 'waiting', ...none }
    return {
      kind: 'question',
      name: region.getAttribute('aria-label') ?? '',
      prompt: region.querySelector('.battle-question__prompt')?.textContent ?? '',
      code: region.querySelector('.battle-question__code')?.textContent ?? null,
      choices: [...region.querySelectorAll('.battle-question__choice')].map((choice) => choice.textContent ?? ''),
    }
  })
}

/**
 * Answers the open questions until the fight is over and its result shows.
 * The server never says which choice is right, so the test knows it from the pools:
 * `pick` gets the index of the right choice and the number of choices, and returns the index to tap.
 * Gives the number of questions answered.
 */
async function answerUntilResult(page: Page, answers: Map<string, string>, pick: (right: number, count: number) => number): Promise<number> {
  const answered = new Set<string>()
  for (let step = 0; step < 60; step++) {
    // Either a question we have not answered opens or the result takes the screen.
    let screen: Screen = { kind: 'waiting', name: '', prompt: '', code: null, choices: [] }
    await expect
      .poll(
        async () => {
          screen = await readScreen(page)
          return screen.kind === 'question' && answered.has(screen.name) ? 'waiting' : screen.kind
        },
        { message: 'a question or the result' },
      )
      .not.toBe('waiting')
    if (screen.kind === 'result') return answered.size
    const right = answers.get(questionKey(screen.prompt, screen.code))
    expect(right, `the pools know the question "${screen.prompt}"`).toBeDefined()
    const rightIndex = screen.choices.indexOf(right!)
    expect(rightIndex, `"${right}" is among the choices ${JSON.stringify(screen.choices)}`).toBeGreaterThanOrEqual(0)
    answered.add(screen.name)
    await anyQuestion(page).getByRole('button').nth(pick(rightIndex, screen.choices.length)).click()
  }
  throw new Error('the fight did not end in 60 questions')
}

/** A perfect fight: every answer right. Ends on the result screen. */
export const winFight = (page: Page, answers: Map<string, string>): Promise<number> => answerUntilResult(page, answers, (right) => right)

/** A hopeless fight: every answer wrong, until the boss wins. Ends on the result screen. */
export const loseFight = (page: Page, answers: Map<string, string>): Promise<number> => answerUntilResult(page, answers, (right, count) => (right + 1) % count)

/** Fills in the registration form that is on the screen and sends it. */
export async function fillRegistration(page: Page, name: string): Promise<void> {
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email', { exact: true }).fill(`${name.trim().toLowerCase() || 'nobody'}@example.com`)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Play' }).click()
}

/** Registers, then scans the booth's link, which starts a fight there. */
export async function registerAndScan(page: Page, boothLink: string, name: string): Promise<void> {
  await page.goto('/register')
  await fillRegistration(page, name)
  await expect(page.getByRole('heading', { name: 'Hub' })).toBeVisible()
  const url = new URL(boothLink)
  await page.goto(`${url.pathname}${url.search}`)
}
