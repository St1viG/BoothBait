import { expect, type Locator, type Page } from '@playwright/test'

/** The `window.bbMock` switches the mock server hands to the page (see `src/api/mock/README.md`). */
interface BbMock {
  correctChoice(): number | null
  dropConnection(afterMs?: number): void
  setPaused(paused: boolean): void
}
declare global {
  interface Window {
    bbMock?: BbMock
  }
}

/** The join window of a test, short so that a fight does not wait the real 15 seconds. */
export const SHORT_JOIN_MS = 3_000

/**
 * The link a QR code opens. The mock is on through `VITE_MOCK=1` of the dev server.
 * Bots stay away unless asked for, so that a fight has the one player the test plays;
 * `joinMs: null` keeps the real 15 second window.
 */
export function scanLink(code: string, options: { joinMs?: number | null; bots?: boolean } = {}): string {
  const { joinMs = SHORT_JOIN_MS, bots = false } = options
  const params = new URLSearchParams({ code })
  if (joinMs !== null) params.set('mockJoinMs', String(joinMs))
  if (!bots) params.set('mockBots', '0')
  return `/scan?${params}`
}

/** The title menu, which the app opens on. */
export const titleMenu = (page: Page): Locator => page.getByRole('heading', { name: 'DUNGEON MASTER' })

/** To the player's own page, through the player card of the Hub. */
export async function openProfile(page: Page): Promise<void> {
  await page.goto('/hub')
  await page.getByRole('link', { name: /^My profile/ }).click()
}

/** The player's plank on the Camp, named after them. */
export const campPlayer = (page: Page, name: string): Locator => page.getByRole('region', { name: new RegExp(`^${name}, rank`) })

/** The Camp's number called `label`: Score, Rank or Flags. */
export const campNumber = (page: Page, label: string): Locator => page.locator('.camp__numbers div', { hasText: label }).locator('dd')

/** The Hub, where the doors and "To the hub" lead. */
export const hub = (page: Page): Locator => page.getByRole('heading', { name: 'Hub' })

/** The question on screen, `seq` being its number in the round. */
export const question = (page: Page, seq: number): Locator => page.getByRole('region', { name: `Question ${seq}`, exact: true })

/** The button that moves on from a fight result. After a capture it is "To the hub". */
export const continueButton = (page: Page): Locator => page.getByRole('button', { name: /^(Continue|To the hub)$/ })

/** Fills in the registration form that is on the screen and sends it. */
export async function fillRegistration(page: Page, name: string): Promise<void> {
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email', { exact: true }).fill(`${name.toLowerCase()}@example.com`)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Play' }).click()
}

/** Registers, then scans the booth code and waits in the join window of that fight. */
export async function register(page: Page, name: string, options: Parameters<typeof scanLink>[1] = {}): Promise<void> {
  await page.goto('/register?mock=1')
  await fillRegistration(page, name)
  await expect(page.getByRole('heading', { name: 'Map' })).toBeVisible()
  await page.goto(scanLink('booth', options))
  await expect(page.getByRole('timer', { name: 'The fight starts in' })).toBeVisible()
}

/** Registers and waits until the first question is open. */
export async function startFight(page: Page, name: string): Promise<void> {
  await register(page, name)
  await expect(question(page, 1)).toBeVisible()
}

/**
 * Answers the open questions until the fight is over and its result shows.
 * `pick` gets the index of the right choice and returns the one to tap.
 */
async function answerUntilResult(page: Page, pick: (correct: number) => number): Promise<void> {
  for (let seq = 1; seq <= 40; seq++) {
    const open = question(page, seq)
    // Either the next question opens or, with the last answer, the result takes the screen.
    await expect.poll(async () => ((await open.count()) > 0 ? 'question' : (await continueButton(page).count()) > 0 ? 'result' : 'waiting')).not.toBe('waiting')
    if ((await continueButton(page).count()) > 0) return
    const correct = await page.evaluate(() => window.bbMock?.correctChoice() ?? null)
    expect(correct, 'the mock has an open question').not.toBeNull()
    await open.getByRole('button').nth(pick(correct!)).click()
  }
  throw new Error('the fight did not end in 40 questions')
}

/** A perfect fight: every answer right. Ends on the result screen. */
export const winFight = (page: Page): Promise<void> => answerUntilResult(page, (correct) => correct)

/** A hopeless fight: every answer wrong, until the boss wins. Ends on the result screen. */
export const loseFight = (page: Page): Promise<void> => answerUntilResult(page, (correct) => (correct + 1) % 4)
