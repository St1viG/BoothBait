import { expect, test } from '@playwright/test'
import { continueButton, loseFight, question, register, scanLink, startFight, winFight } from './support.ts'

test.describe('registration', () => {
  test('at the booth asks for a name and refuses a bad one', async ({ page }) => {
    await page.goto(scanLink('booth'))
    await expect(page.getByRole('heading', { name: 'Welcome to BoothBait' })).toBeVisible()
    await expect(page.getByText('Your first fight is against CLion, right here at our booth.')).toBeVisible()

    await page.getByRole('button', { name: 'Start fighting' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByLabel('Your name')).toHaveAttribute('aria-invalid', 'true')
    // Still on the form: nobody was registered.
    await expect(page.getByRole('timer')).toHaveCount(0)
  })

  test('takes a name and goes straight into a join window with the player in it', async ({ page }) => {
    await register(page, 'Ada')
    await expect(page.getByRole('heading', { name: /CLion at /i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /In this round \(1\/5\)/ })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Ada' })).toContainText('you')
  })

  test('is not offered again to someone who has registered', async ({ page }) => {
    await register(page, 'Ada')
    await page.goto(scanLink('pycharm-hall'))
    // Registered, so a far spot is a fight and not a trip to the booth.
    await expect(page.getByRole('heading', { name: 'Register at our booth first' })).toHaveCount(0)
    await expect(page.getByRole('timer', { name: 'The fight starts in' })).toBeVisible()
  })
})

test.describe('the join window', () => {
  // The only test that waits out the mock's real window of 15 seconds.
  test('counts down 15 seconds and then the fight starts', async ({ page }) => {
    await register(page, 'Ada', { joinMs: null })
    const timer = page.getByRole('timer', { name: 'The fight starts in' })
    await expect(timer).toHaveText(/^0:(1[0-5]|0\d)$/)
    await expect(question(page, 1)).toHaveCount(0)
    await expect(question(page, 1)).toBeVisible({ timeout: 20_000 })
    await expect(timer).toHaveCount(0)
  })

  test('can be left at no cost', async ({ page }) => {
    await register(page, 'Ada')
    await page.getByRole('button', { name: 'Leave' }).click()
    await expect(page.getByRole('heading', { name: 'You left the fight' })).toBeVisible()
    await expect(page.getByText('You left before the fight started, so it cost nothing.')).toBeVisible()
  })
})

test.describe('a fight', () => {
  test('won with every answer right captures the flag', async ({ page }) => {
    await startFight(page, 'Ada')
    await expect(question(page, 1).getByRole('button')).toHaveCount(4)

    await winFight(page)
    await expect(page.getByRole('heading', { name: 'Flag captured!' })).toBeVisible()
    await expect(page.getByText('CLion has fallen')).toBeVisible()
    await expect(page.getByText(/Yours until someone steals it\./)).toBeVisible()
    await expect(page.getByRole('img', { name: 'CLion, defeated' })).toBeVisible()
    await expect(page.getByText('Your fight time')).toBeVisible()
    await expect(page.getByText('+100', { exact: true })).toBeVisible()
    // The cooldown of the spot starts at once.
    await expect(page.getByText('Fight here again in')).toBeVisible()

    // The email prompt of the first fight comes first, then the map the button asked for.
    await page.getByRole('button', { name: 'To the hub' }).click()
    await expect(page.getByRole('heading', { name: 'Nice first fight, Ada!' })).toBeVisible()
    await page.getByRole('button', { name: 'Later' }).click()
    await expect(page.getByRole('heading', { name: 'Map' })).toBeVisible()
  })

  test('captured leads to the leaderboard too', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await page.getByRole('button', { name: 'Leaderboard' }).click()
    await page.getByRole('button', { name: 'Later' }).click()
    await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
  })

  test('lost with wrong answers ends in death and costs points', async ({ page }) => {
    await startFight(page, 'Ada')

    await loseFight(page)
    await expect(page.getByRole('heading', { name: 'The boss got you' })).toBeVisible()
    await expect(page.getByText('Points lost')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Leaderboard' })).toBeInViewport()
    await expect(page.getByRole('button', { name: 'To the hub' })).toBeInViewport()
    await expect(page.getByText(/cannot fight at .* for a while/)).toBeVisible()
    await expect(page.getByText('Fight here again in')).toBeVisible()
    await continueButton(page).click()
    await expect(page.getByRole('heading', { name: 'Nice first fight, Ada!' })).toBeVisible()
  })

  test('shows what a wrong answer did', async ({ page }) => {
    await startFight(page, 'Ada')
    const correct = await page.evaluate(() => window.bbMock?.correctChoice() ?? null)
    await question(page, 1).getByRole('button').nth((correct! + 1) % 4).click()
    // All the choices lock while the answer is on its way, and the next question opens.
    await expect(question(page, 2)).toBeVisible()
    await expect(page.locator('.battle__feedback')).toBeVisible()
  })

  test('leaving asks first, and keeping on fighting goes back to the question', async ({ page }) => {
    await startFight(page, 'Ada')
    await page.getByRole('button', { name: 'Leave fight' }).click()
    await expect(page.getByRole('heading', { name: 'Leave this fight?' })).toBeVisible()
    await expect(page.getByText(/points/i).first()).toBeVisible()

    await page.getByRole('button', { name: 'Keep fighting' }).click()
    await expect(page.getByRole('heading', { name: 'Leave this fight?' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: /^Question \d+$/ })).toBeVisible()
  })

  test('left after the warning costs the same points as losing', async ({ page }) => {
    await startFight(page, 'Ada')
    await page.getByRole('button', { name: 'Leave fight' }).click()
    await page.getByRole('button', { name: 'Leave and lose points' }).click()

    await expect(page.getByRole('heading', { name: 'You left the fight' })).toBeVisible()
    await expect(page.getByText('Leaving costs the same points as losing.')).toBeVisible()
    await continueButton(page).click()
    await expect(page.getByRole('heading', { name: 'Nice first fight, Ada!' })).toBeVisible()
  })
})

test.describe('trouble during a fight', () => {
  test('a dropped connection shows the banner and then recovers', async ({ page }) => {
    await startFight(page, 'Ada')
    await page.evaluate(() => window.bbMock?.dropConnection(2_500))

    const banner = page.getByRole('status').filter({ hasText: 'Connection lost' })
    await expect(banner).toBeVisible()
    await expect(banner).toContainText('a running fight does not wait for you')

    // It comes back with a new snapshot, and the fight goes on where it was.
    await expect(banner).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByRole('region', { name: /^Question \d+$/ })).toBeVisible()
  })

  test('a pause cancels the fight, with no points lost', async ({ page }) => {
    await startFight(page, 'Ada')
    await page.evaluate(() => window.bbMock?.setPaused(true))

    await expect(page.getByRole('heading', { name: 'The fight was cancelled' })).toBeVisible()
    await expect(page.getByText('The game was paused.')).toBeVisible()
    await expect(page.getByText(/no points lost or gained, and no cooldown/)).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: 'The game is paused' })).toBeVisible()

    // While paused, a scan is refused; once resumed the banner is gone.
    await continueButton(page).click()
    await page.evaluate(() => window.bbMock?.setPaused(false))
    await expect(page.getByRole('status').filter({ hasText: 'The game is paused' })).toHaveCount(0)
  })
})
