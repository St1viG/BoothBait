import { expect, type Page, test } from '@playwright/test'
import { register, scanLink } from './support.ts'

test.describe('a scan from someone who has not registered', () => {
  test('of a far spot sends them to the booth', async ({ page }) => {
    await page.goto(scanLink('pycharm-hall'))
    await expect(page.getByRole('heading', { name: 'Register at our booth first' })).toBeVisible()
    await expect(page.getByText('Go to the BoothBait booth, scan its QR code')).toBeVisible()
    // There is no way to register from here: only the way back to the welcome page.
    await expect(page.getByLabel('Your name')).toHaveCount(0)
    await page.getByRole('button', { name: 'OK' }).click()
    await expect(page.getByRole('heading', { name: 'BoothBait' })).toBeVisible()
  })

  test('of an expired code says to scan again', async ({ page }) => {
    await page.goto(scanLink('expired'))
    await expect(page.getByRole('heading', { name: 'Could not use this code' })).toBeVisible()
    await expect(page.getByRole('alert')).toContainText(/scan/i)
  })

  test('of a code nobody knows is refused', async ({ page }) => {
    await page.goto(scanLink('no-such-spot'))
    await expect(page.getByRole('heading', { name: 'Could not use this code' })).toBeVisible()
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.getByRole('heading', { name: 'BoothBait' })).toBeVisible()
  })

  test('of a link without a code is explained', async ({ page }) => {
    await page.goto('/scan')
    await expect(page.getByRole('alert')).toHaveText('This link has no code. Scan the QR code again.')
  })
})

/**
 * Registers, then opens the link on a fresh page load: the mock forgets its rounds on a reload but
 * the player stays signed in, so the scan comes from a registered player in no round. The mock only
 * gives the `x-*` refusals to registered players; an unregistered one is always told to go to the booth.
 */
async function scanAsPlayer(page: Page, code: string): Promise<void> {
  await register(page, 'Ada')
  await page.goto(scanLink(code))
}

// One refusal per code, in the words of describeScan.ts. A refusal comes with the way out: "OK".
const refusals: { code: string; title: string; text: RegExp }[] = [
  { code: 'x-running', title: 'A fight is in progress here', text: /wait for the round to end/ },
  { code: 'x-full', title: 'This round is full', text: /Five players are already waiting/ },
  { code: 'x-holder', title: 'This flag is already yours', text: /You hold the flag/ },
  { code: 'x-cooldown', title: 'You are on cooldown here', text: /You fought .* recently/ },
  { code: 'x-paused', title: 'The game is paused', text: /organizers paused the game/ },
  { code: 'x-closing', title: 'Fights are closing soon', text: /No new fights start/ },
  { code: 'x-unavailable', title: 'No boss here yet', text: /no boss to fight/ },
  { code: 'x-notstarted', title: 'The game has not started', text: /Wait for the organizers/ },
  { code: 'x-ended', title: 'The game is over', text: /final leaderboard/ },
]

test.describe('every refusal of a scan', () => {
  for (const { code, title, text } of refusals) {
    test(`${code}: ${title}`, async ({ page }) => {
      await scanAsPlayer(page, code)
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await expect(page.getByText(text)).toBeVisible()
      await page.getByRole('button', { name: 'OK' }).click()
      await expect(page.getByRole('heading', { name: title })).toHaveCount(0)
      await expect(page).toHaveURL(/\/$/)
    })
  }

  test('x-cooldown counts down to the next try', async ({ page }) => {
    await scanAsPlayer(page, 'x-cooldown')
    const timer = page.getByRole('timer')
    await expect(timer).toContainText('You can fight here again in')
    await expect(timer).toContainText(/\d+:\d\d/)
  })

  test('x-fighting leaves a player who is in no round on the home page', async ({ page }) => {
    // The scan screen never shows "already fighting": the app shows the fight itself, and with no round to show it goes home.
    await scanAsPlayer(page, 'x-fighting')
    await expect(page.getByRole('heading', { name: 'Could not use this code' })).toHaveCount(0)
  })
})
