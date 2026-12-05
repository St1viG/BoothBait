import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test'
import { encode } from 'uqr'
import { qrPath } from '../src/features/tablet/qrPath.ts'
import { Admin, PairedTablet } from './api.ts'
import { continueButton, loseFight, question, winFight } from './fight.ts'
import { ADMIN_PASSWORD, Stack } from './stack.ts'

// One game from the admin's first click to the second player's death, with the display and a
// tablet open beside it, all against the real server. The tests run in order and share the game.

const LAPTOP = { width: 1366, height: 900 }
const BIG_SCREEN = { width: 1920, height: 1080 }
const TABLET = { width: 1024, height: 768 }

test.describe.configure({ mode: 'serial' })

let stack: Stack
let admin: Admin
let answers: Map<string, string>
let displayContext: BrowserContext
let display: Page
let tabletContext: BrowserContext
let tablet: Page
let tabletApi: PairedTablet

async function newPlayerPage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, baseURL: stack.url })
  return { context, page: await context.newPage() }
}

/** The path of the QR code the tablet page draws, to compare with the link the server says it holds. */
async function drawnQr(page: Page): Promise<string> {
  return (await page.locator('.bb-tablet__qr path').getAttribute('d')) ?? ''
}

/** One figure of the profile, by its label. */
const profileStat = (page: Page, label: string) => page.locator('.profile__stats div', { hasText: label }).locator('dd')

const expectedQr = (link: string): string => qrPath(encode(link, { ecc: 'M', border: 0 }).data, 4)

test.beforeAll(async ({ browser }) => {
  stack = await Stack.start()
  admin = await Admin.login(stack)
  answers = await admin.answerKey()
  displayContext = await browser.newContext({ viewport: BIG_SCREEN, baseURL: stack.url })
  tabletContext = await browser.newContext({ viewport: TABLET, baseURL: stack.url })
})

test.afterAll(async () => {
  await ada?.context.close()
  await displayContext?.close()
  await tabletContext?.close()
  await stack?.dispose()
})

test('the admin logs in, shortens the game and starts it', async ({ browser }) => {
  const context = await browser.newContext({ viewport: LAPTOP, baseURL: stack.url })
  const page = await context.newPage()
  await page.goto('/admin')

  await page.getByLabel('Admin password').fill('wrong')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Wrong password.')

  await page.getByLabel('Admin password').fill(ADMIN_PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible()
  await expect(page.locator('.bb-admin__state')).toHaveText('Not started')

  // Short settings: a one second join window, six seconds a question, a boss that dies in three right answers.
  const tab = (name: string) => page.getByRole('navigation', { name: 'Admin sections' }).getByRole('button', { name, exact: true })
  const setting = (label: string) => page.locator('label.bb-admin__field', { hasText: label }).locator('input')
  await tab('Settings').click()
  await setting('Join window').fill('1')
  await setting('Time per question').fill('6')
  await setting('QR code refresh').fill('4')
  await setting('Player health').fill('60')
  await setting('Boss health').fill('30')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved. Running rounds keep their old settings.')).toBeVisible()
  const saved = await admin.config()
  expect(saved.rounds).toMatchObject({ joinWindowMs: 1000, questionTimeMs: 6000, qrRefreshMs: 4000 })
  expect(saved.combat).toMatchObject({ playerHealth: 60, bossHealth: 30 })

  // A POI with a boss and a flag, through the form, and the code that pairs its tablet.
  await tab('POIs').click()
  await expect(page.getByRole('img', { name: 'Booth registration code' })).toBeVisible()
  await page.getByRole('button', { name: 'Add a POI' }).click()
  await page.getByLabel('Id', { exact: true }).fill('clion-stage')
  await page.getByLabel('Name').fill('Clion Stage')
  await page.getByLabel('Boss').selectOption('clion')
  await page.getByLabel('Map position across (0 to 1)').fill('0.3')
  await page.getByLabel('Map position down (0 to 1)').fill('0.4')
  await page.getByLabel('Has a flag to capture').check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: 'clion-stage' })
  await expect(row).toContainText('CLion')
  await row.getByRole('button', { name: 'Pair tablet' }).click()
  const code = (await row.locator('.bb-admin__code').textContent()) ?? ''
  expect(code).toMatch(/^[A-Z0-9]{6}$/)

  // The tablet pairs with that code.
  tablet = await tabletContext.newPage()
  await tablet.goto('/tablet')
  await tablet.getByLabel('Pairing code from the admin panel').fill(code)
  await tablet.getByRole('button', { name: 'Pair' }).click()
  await expect(tablet.getByRole('heading', { name: 'CLion' })).toBeVisible()
  await expect(tablet.getByText('The game has not started yet')).toBeVisible()

  // The same POI list says its tablet is paired.
  await expect.poll(async () => (await admin.pois()).pois.find((poi) => poi.id === 'clion-stage')?.tabletPaired).toBe(true)

  await tab('Game').click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.bb-admin__state')).toHaveText('Running')
  await expect(page.getByText('Next flag reset at')).toBeVisible()
  await context.close()

  // The tablet and the display follow without a reload.
  await expect(tablet.getByText('Waiting for a challenger')).toBeVisible()
  tabletApi = PairedTablet.fromToken(stack, await tablet.evaluate(() => localStorage.getItem('bb.tabletToken') ?? ''), 'clion-stage')
  display = await displayContext.newPage()
  await display.goto('/display')
  await expect(display.getByRole('heading', { name: 'BoothBait' })).toBeVisible()
  await expect(display.getByText('No players yet. Be the first!')).toBeVisible()
  await expect(display.getByText('No fight right now. Find a boss and scan its QR code!')).toBeVisible()
  await expect(display.locator('.bb-display__status')).toContainText(/Flags reset in/)
})

test('the tablet shows the QR code of the server, and it changes', async () => {
  const link = (await tabletApi.snapshot()).qr?.url ?? ''
  expect(link).toMatch(new RegExp(`^${stack.url}/scan\\?code=.+`))
  const drawsServersCode = async () => (await drawnQr(tablet)) === expectedQr((await tabletApi.snapshot()).qr!.url)
  await expect.poll(drawsServersCode, { message: 'the tablet draws the QR code the server holds' }).toBe(true)

  const first = await drawnQr(tablet)
  await expect.poll(() => drawnQr(tablet), { timeout: 12_000, message: 'the code is renewed every 4 seconds' }).not.toBe(first)
  // And it is still the server's code, so a phone that scans it is let in.
  await expect.poll(drawsServersCode).toBe(true)
})

let ada: { context: BrowserContext; page: Page }

test('a player scans the booth link, registers and wins the first fight', async ({ browser }) => {
  ada = await newPlayerPage(browser)
  const { page } = ada
  const booth = new URL(await admin.boothUrl())
  await page.goto(`${booth.pathname}${booth.search}`)
  await expect(page.getByRole('heading', { name: 'Welcome to BoothBait' })).toBeVisible()

  // A name of spaces is refused.
  await page.getByLabel('Your name').fill('   ')
  await page.getByRole('button', { name: 'Start fighting' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Your name').fill('Ada')
  await page.getByRole('button', { name: 'Start fighting' }).click()
  await expect(question(page, 1)).toBeVisible()
  await expect(display.locator('.bb-leaderboard__name', { hasText: 'Ada' })).toBeVisible()

  await winFight(page, answers)
  // The booth is a spot with a flag too, so beating its boss captures it.
  await expect(page.getByRole('heading', { name: 'Flag captured!' })).toBeVisible()
  await expect(page.getByText(/You beat CLion in .* and captured the flag at JetBrains booth\./)).toBeVisible()
  await expect(page.getByText('+100', { exact: true })).toBeVisible()
  await expect(page.getByText('Fight here again in')).toBeVisible()
  // The feed names the boss of the flag, not the spot.
  await expect(display.locator('.bb-feed__event', { hasText: 'Ada captured the CLion flag' })).toHaveCount(1)
})

test('Ada leaves her email and sees her profile', async () => {
  const { page } = ada
  await continueButton(page).click()
  await expect(page.getByRole('heading', { name: 'Nice first fight, Ada!' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Save my email' }).click()
  await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
  await expect(page.getByText('Saved. We will contact you there if you win a prize.')).toBeVisible()
  await expect(profileStat(page, 'Score')).toHaveText('100')
  await expect(profileStat(page, 'Rank')).toHaveText('#1')
  await expect(profileStat(page, 'Flags')).toHaveText('1')
  await expect(page.getByRole('listitem').filter({ hasText: 'JetBrains booth · CLion' })).toContainText('+10/min')
})

test('Ada scans the stage tablet, fights while the tablet and the display watch, and captures the flag', async () => {
  const { page } = ada
  await page.goto(await tabletApi.scanPath())
  await expect(page.getByRole('heading', { name: /CLion at Clion Stage/ })).toBeVisible()
  await expect(question(page, 1)).toBeVisible()

  // The tablet shows the running fight and the display streams it with the question.
  await expect(tablet.getByText('Fight in progress')).toBeVisible()
  await expect(tablet.locator('.bb-tablet__fighters')).toContainText('Ada')
  await expect(display.getByRole('heading', { name: /CLion at Clion Stage/ })).toBeVisible()
  await expect(display.locator('.bb-fight__fighter', { hasText: 'Ada' })).toBeVisible()
  await expect(display.locator('.bb-fight__prompt')).toContainText('Q1:')
  await expect(display.locator('.bb-display__status')).toContainText('1')

  await winFight(page, answers)
  await expect(page.getByRole('heading', { name: 'Flag captured!' })).toBeVisible()
  await expect(page.getByText(/You beat CLion in .* and captured the flag at Clion Stage\./)).toBeVisible()

  // The flag shows on the tablet, and the feed of the display says so.
  await expect(tablet.getByText('Held by')).toContainText('Ada')
  await expect(display.locator('.bb-feed__event', { hasText: 'Ada captured the CLion flag' })).toHaveCount(2)
  // The display keeps the ended fight on screen for a few seconds, then it is idle again.
  await expect(display.getByText('No fight right now. Find a boss and scan its QR code!')).toBeVisible({ timeout: 15_000 })

  await continueButton(page).click()
  await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
  await expect(profileStat(page, 'Score')).toHaveText(/^2\d\d$/)
  await expect(profileStat(page, 'Flags')).toHaveText('2')
})

test('a second player loses on purpose and sees the death result', async ({ browser }) => {
  const bea = await newPlayerPage(browser)
  const { page } = bea
  const booth = new URL(await admin.boothUrl())
  await page.goto(`${booth.pathname}${booth.search}`)
  await page.getByLabel('Your name').fill('Bea')
  await page.getByRole('button', { name: 'Start fighting' }).click()
  await expect(question(page, 1)).toBeVisible()

  // The booth's flag is Ada's, so this fight is against a holder; losing it is losing it.
  await loseFight(page, answers)
  await expect(page.getByRole('heading', { name: 'The boss got you' })).toBeVisible()
  await expect(page.getByText(/JetBrains booth for a while/)).toBeVisible()
  await expect(page.getByText('Fight here again in')).toBeVisible()
  await expect(display.locator('.bb-feed__event', { hasText: 'Bea was beaten by CLion' })).toBeVisible()

  await continueButton(page).click()
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(page.getByRole('heading', { name: 'Bea' })).toBeVisible()
  await expect(profileStat(page, 'Flags')).toHaveText('0')
  await expect(profileStat(page, 'Rank')).toHaveText('#2')
  await expect(page.getByRole('listitem').filter({ hasText: 'JetBrains booth' })).toBeVisible()
  await bea.context.close()

  // The display ranks them.
  const rows = display.locator('.bb-leaderboard__row')
  await expect(rows.nth(0)).toContainText(/Ada.*2\d\d/)
  await expect(rows.nth(1)).toContainText('Bea')
})
