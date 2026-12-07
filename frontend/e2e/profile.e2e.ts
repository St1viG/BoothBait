import { expect, test } from '@playwright/test'
import { campNumber, campPlayer, continueButton, loseFight, openProfile, startFight, winFight } from './support.ts'

test.describe('the profile after a fight, on the Camp', () => {
  test('has the email from registration, and nothing asks for it again', async ({ page }) => {
    await startFight(page, 'Ada')
    await loseFight(page)
    await continueButton(page).click()

    await openProfile(page)
    await expect(campPlayer(page, 'Ada')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Stats', selected: true })).toBeVisible()
    await expect(page.getByText('Saved. We will contact you there if you win a prize.')).toBeVisible()
  })

  test('the profile shows the score, the rank and the flag that was captured', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()
    await page.getByRole('link', { name: /^My profile/ }).click()

    await expect(campPlayer(page, 'Ada')).toBeVisible()
    await expect(campNumber(page, 'Score')).toHaveText('100')
    await expect(campNumber(page, 'Rank')).toHaveText(/^#\d+$/)
    await expect(campNumber(page, 'Flags')).toHaveText('1')
    await expect(page.getByRole('heading', { name: 'Your chronicle' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Your flags' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'IntelliJ IDEA' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Cooldowns' })).toBeVisible()
  })

  test('the profile page opens by its address and keeps the account over a reload', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()

    await page.goto('/profile')
    await expect(campPlayer(page, 'Ada')).toBeVisible()
    await page.reload()
    await expect(campPlayer(page, 'Ada')).toBeVisible()
  })
})
