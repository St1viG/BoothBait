import { expect, test } from '@playwright/test'
import { continueButton, loseFight, openProfile, startFight, winFight } from './support.ts'

test.describe('email and profile after the first fight', () => {
  test('the form refuses a bad address and a missing consent, then saves a good one', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()

    const email = page.getByRole('textbox', { name: 'Email' })
    const save = page.getByRole('button', { name: 'Save my email' })
    await expect(page.getByRole('heading', { name: 'Nice first fight, Ada!' })).toBeVisible()

    await email.fill('not-an-address')
    await save.click()
    await expect(page.getByRole('alert')).toHaveText('That does not look like an email address.')
    await expect(email).toHaveAttribute('aria-invalid', 'true')

    await email.fill('ada@example.com')
    await save.click()
    await expect(page.getByRole('alert')).toHaveText('Tick the box to let us store your email.')

    await page.getByRole('checkbox').check()
    await save.click()
    await expect(page.getByText('Saved. We will contact you there if you win a prize.')).toBeVisible()
  })

  test('"Later" skips the prompt, and the profile asks again', async ({ page }) => {
    await startFight(page, 'Ada')
    await loseFight(page)
    await continueButton(page).click()

    await page.getByRole('button', { name: 'Later' }).click()
    // "To the hub" led to the Hub; the map behind it has the way to the main menu.
    await page.getByRole('link', { name: 'Dungeons' }).click()
    await page.getByRole('button', { name: 'Main menu' }).click()
    await openProfile(page)
    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
    // The player has not given an address yet, so the profile carries the form.
    await expect(page.getByRole('heading', { name: 'Your email' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible()
  })

  test('the profile shows the score, the rank and the flag that was captured', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()
    await page.getByRole('button', { name: 'Later' }).click()
    await page.getByRole('link', { name: /^My profile/ }).click()

    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
    const stats = page.locator('.profile__stats')
    await expect(stats.locator('div', { hasText: 'Score' }).locator('dd')).toHaveText('100')
    await expect(stats.locator('div', { hasText: 'Rank' }).locator('dd')).toHaveText(/^#\d+$/)
    await expect(stats.locator('div', { hasText: 'Flags' }).locator('dd')).toHaveText('1')
    await expect(page.getByRole('heading', { name: 'Your flags' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'CLion' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Cooldowns' })).toBeVisible()
  })

  test('the profile page opens by its address and keeps the account over a reload', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()
    await page.getByRole('button', { name: 'Later' }).click()

    await page.goto('/profile')
    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
  })
})
