import { expect, test } from '@playwright/test'
import { continueButton, question, winFight } from './support.ts'

// Test mode: no sign-up, no QR code and nothing to wait for between fights.
test('fights from the menu, again and again, and leaves', async ({ page }) => {
  await page.goto('/?test=1')
  await expect(page.getByRole('heading', { name: 'Test mode' })).toBeVisible()

  const spot = page.getByRole('button', { name: /IntelliJ IDEA · Lab/ })
  await spot.click()
  await expect(question(page, 1)).toBeVisible()
  await winFight(page)
  await continueButton(page).click()

  // The flag is theirs now, and they can fight for it again at once.
  await expect(spot).toContainText('(yours)')
  await spot.click()
  await expect(question(page, 1)).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Test mode' })).toBeVisible()

  await page.getByRole('button', { name: 'Leave test mode' }).click()
  await expect(page.getByRole('heading', { name: 'DUNGEON MASTER' })).toBeVisible()
})
