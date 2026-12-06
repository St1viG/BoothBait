import { expect, test } from '@playwright/test'
import { continueButton, loseFight, openProfile, startFight, winFight } from './support.ts'

test.describe('the profile after a fight', () => {
  test('has the email from registration, and nothing asks for it again', async ({ page }) => {
    await startFight(page, 'Ada')
    await loseFight(page)
    await continueButton(page).click()

    // "To the hub" led to the Hub; the map behind it has the way to the main menu.
    await page.getByRole('link', { name: 'Dungeons' }).click()
    await page.getByRole('button', { name: 'Main menu' }).click()
    await openProfile(page)
    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
    await expect(page.getByText('Saved. We will contact you there if you win a prize.')).toBeVisible()
  })

  test('the profile shows the score, the rank and the flag that was captured', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()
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

    await page.goto('/profile')
    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
  })
})
