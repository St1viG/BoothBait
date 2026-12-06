import { expect, test } from '@playwright/test'
import { continueButton, scanLink, startFight, winFight } from './support.ts'

test.describe('the dungeons', () => {
  test('list every spot, sealed for a visitor, with where to find it', async ({ page }) => {
    await page.goto('/dungeons')
    await expect(page.getByRole('heading', { name: 'Dungeons' })).toBeVisible()
    const rows = page.getByRole('list', { name: 'Dungeons' }).getByRole('listitem')
    await expect(rows).toHaveCount(5)
    await expect(rows.filter({ hasText: 'Cafe' })).toContainText('sealed')
    await expect(rows.filter({ hasText: 'Cafe' })).toContainText('Next to the coffee counter')
  })

  test('open the venue map with the way to the spot that was tapped', async ({ page }) => {
    // A refused scan still tells the app where the phone is.
    await page.goto(scanLink('pycharm-hall'))
    await expect(page.getByRole('heading', { name: 'Register first' })).toBeVisible()
    await page.goto('/dungeons')
    await expect(page.getByRole('list', { name: 'Dungeons' }).getByText('You are here')).toBeVisible()
    await page.getByRole('link', { name: 'Cafe: show the way there' }).click()
    await expect(page).toHaveURL(/\/map\?spot=web-cafe$/)
    await expect(page.getByText('Cafe is right on the map.')).toBeVisible()
    await page.getByRole('link', { name: 'Back to the dungeons' }).click()
    await expect(page.getByRole('heading', { name: 'Dungeons' })).toBeVisible()
  })

  test('mark the player\'s own flag, and lead to the scanner and the hub', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()
    await page.goto('/dungeons')
    const first = page.getByRole('list', { name: 'Dungeons' }).getByRole('listitem').first()
    await expect(first).toContainText('you hold the flag')
    await expect(first).toContainText('Yours')
    await expect(page.getByLabel('Flags you hold: 1 of 5')).toBeVisible()
    await page.getByRole('link', { name: 'Hub', exact: true }).click()
    await expect(page).toHaveURL(/\/hub$/)
    await page.goBack()
    await page.getByRole('link', { name: 'Scan rune' }).click()
    await expect(page).toHaveURL(/\/scanner$/)
  })

  for (const size of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) {
    test(`fit a ${size.width}x${size.height} screen`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('/dungeons')
      await expect(page.getByRole('list', { name: 'Dungeons' }).getByRole('listitem')).toHaveCount(5)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width)
      await expect(page.getByRole('link', { name: 'Scan rune' })).toBeInViewport({ ratio: 1 })
    })
  }
})
