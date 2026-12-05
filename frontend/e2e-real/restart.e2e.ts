import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test'
import { readdirSync, statSync } from 'node:fs'
import { Admin } from './api.ts'
import { continueButton, loseFight, question, winFight } from './fight.ts'
import { Stack } from './stack.ts'

// The server is stopped and started again on the same database while players are signed in and
// while a fight runs. The tests run in order and share the game.

test.describe.configure({ mode: 'serial' })

let stack: Stack
let admin: Admin
let answers: Map<string, string>

const contexts: BrowserContext[] = []

async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, baseURL: stack.url })
  contexts.push(context)
  return await context.newPage()
}

const profileStat = (page: Page, label: string) => page.locator('.profile__stats div', { hasText: label }).locator('dd')
const offlineBanner = (page: Page) => page.getByRole('status').filter({ hasText: 'Connection lost' })

async function registerAt(page: Page, link: string, name: string): Promise<void> {
  const url = new URL(link)
  await page.goto(`${url.pathname}${url.search}`)
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('button', { name: 'Start fighting' }).click()
  await expect(question(page, 1)).toBeVisible()
}

test.beforeAll(async () => {
  stack = await Stack.start()
  admin = await Admin.login(stack)
  answers = await admin.answerKey()
  await admin.patchConfig({ rounds: { joinWindowMs: 1000, questionTimeMs: 6000 }, combat: { bossHealth: 30, playerHealth: 60 } })
  await admin.startGame()
})

test.afterAll(async () => {
  for (const context of contexts) await context.close()
  await stack?.dispose()
})

/** Waits until the server has written to its database after `since`: what a fight ends with is saved within a second. */
async function savedSince(since: number): Promise<void> {
  await expect
    .poll(() => Math.max(...readdirSync(stack.dir).filter((name) => name.startsWith('game.db')).map((name) => statSync(`${stack.dir}/${name}`).mtimeMs)), { message: 'the server saved the game' })
    .toBeGreaterThan(since)
}

test('a signed-in player keeps the score and the flag through a restart of the server', async ({ browser }) => {
  const ada = await phone(browser)
  const boothLink = await admin.boothUrl()
  await registerAt(ada, boothLink, 'Ada')

  const before = Date.now()
  await winFight(ada, answers)
  await expect(ada.getByRole('heading', { name: 'Flag captured!' })).toBeVisible()
  await continueButton(ada).click()
  await ada.getByRole('button', { name: 'Later' }).click()
  await expect(profileStat(ada, 'Score')).toHaveText('100')
  await expect(profileStat(ada, 'Flags')).toHaveText('1')
  await savedSince(before)

  // The server goes away: the page says so and keeps what it knows.
  await stack.stopServer()
  await expect(offlineBanner(ada)).toBeVisible()
  await expect(profileStat(ada, 'Score')).toHaveText('100')

  // And comes back on the same database: the banner goes without a reload.
  await stack.startServer()
  await expect(offlineBanner(ada)).toHaveCount(0)
  await expect(profileStat(ada, 'Score')).toHaveText('100')

  // A fresh load of the page: still signed in, with the score, the rank and the flag.
  await ada.reload()
  // Signed in: the app knows her, and (not having given an email) asks for it again; skipping lasts as long as the page.
  await expect(ada.getByRole('heading', { name: 'Nice first fight, Ada!' })).toBeVisible()
  await ada.getByRole('button', { name: 'Later' }).click()
  await expect(ada.getByRole('heading', { name: 'Ada' })).toBeVisible()
  await expect(profileStat(ada, 'Score')).toHaveText(/^1\d\d$/)
  await expect(profileStat(ada, 'Rank')).toHaveText('#1')
  await expect(profileStat(ada, 'Flags')).toHaveText('1')
  await expect(ada.getByRole('listitem').filter({ hasText: 'JetBrains booth · CLion' })).toBeVisible()

  // The game is still running, and the booth link printed before the restart still registers a player.
  // (Admin tokens are not saved: the helper logs in again.)
  expect((await admin.config()).combat.bossHealth).toBe(30)
  expect((await admin.pois()).pois.map((poi) => poi.id)).toContain('booth')
  const bea = await phone(browser)
  await registerAt(bea, boothLink, 'Bea')
  await bea.getByRole('button', { name: 'Leave fight' }).click()
  await bea.getByRole('button', { name: 'Leave and lose points' }).click()
  await expect(bea.getByRole('heading', { name: 'You left the fight' })).toBeVisible()
})

test('a fight that is running when the server drops: the banner, an error on a tap, and a settled screen when it is back', async ({ browser }) => {
  const cleo = await phone(browser)
  const boothLink = await admin.boothUrl()
  await registerAt(cleo, boothLink, 'Cleo')

  await stack.stopServer()
  await expect(offlineBanner(cleo)).toBeVisible()
  // A tap while the server is away does not reach it: the answer says so and the buttons come back.
  await question(cleo, 1).getByRole('button').first().click()
  await expect(cleo.getByRole('alert')).toBeVisible()
  await expect(question(cleo, 1).getByRole('button').first()).toBeEnabled()

  // The server forgets the round when it restarts, and nobody gains or loses points for it: the
  // phone ends up on the profile, without a banner and without the fight.
  await stack.startServer()
  await expect(offlineBanner(cleo)).toHaveCount(0)
  await expect(cleo.getByRole('region', { name: /^Question \d+$/ })).toHaveCount(0)
  await expect(cleo.getByRole('heading', { name: 'Cleo' })).toBeVisible()
  await expect(profileStat(cleo, 'Score')).toHaveText('0')
  await expect(cleo.getByText('Fight here again in')).toHaveCount(0)

  // No cooldown started, so the next scan is a new fight, and a lost one ends as usual.
  const url = new URL(boothLink)
  await cleo.goto(`${url.pathname}${url.search}`)
  await expect(question(cleo, 1)).toBeVisible()
  await loseFight(cleo, answers)
  await expect(cleo.getByRole('heading', { name: 'The boss got you' })).toBeVisible()
})

test('a phone that loses its network in a fight sees the banner, and the fight went on without it when it is back', async ({ browser }) => {
  // A lot of health, so that the fight is still on after the half minute the phone is away.
  await admin.patchConfig({ combat: { playerHealth: 300 } })
  const dan = await phone(browser)
  await registerAt(dan, await admin.boothUrl(), 'Dan')
  const context = dan.context()

  await context.setOffline(true)
  await expect(offlineBanner(dan)).toBeVisible({ timeout: 30_000 })

  // The questions are not waiting for him: the ones that ran out cost health, and the new snapshot says so.
  await context.setOffline(false)
  await expect(offlineBanner(dan)).toHaveCount(0, { timeout: 30_000 })
  const health = dan.getByRole('meter', { name: 'Dan health' })
  await expect(health).toHaveAttribute('aria-valuemax', '300')
  await expect(health).not.toHaveAttribute('aria-valuenow', '300')

  // Back in the fight, or already out of it: either way a lost one ends with the death result.
  await loseFight(dan, answers)
  await expect(dan.getByRole('heading', { name: 'The boss got you' })).toBeVisible()
})
