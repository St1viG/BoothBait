import { expect, test } from '@playwright/test'
import { register, scanLink, titleMenu } from './support.ts'

test.describe('the map', () => {
  test('shows the spots and their hints, and where the player last scanned', async ({ page }) => {
    await page.goto('/map')
    const spots = page.getByRole('list', { name: 'Spots' })
    await expect(spots.getByRole('listitem')).toHaveCount(5)
    await expect(spots).toContainText('Left of the main stage')
    await expect(page.getByText('Scan a spot’s QR code and the map shows where you are.')).toBeVisible()

    // A refused scan still tells the app where the phone is, and it is remembered after a reload.
    await page.goto(scanLink('pycharm-hall'))
    await expect(page.getByRole('heading', { name: 'Register at our booth first' })).toBeVisible()
    await page.goto('/map')
    await expect(page.getByText(/^You were at Main hall \(scanned at .+\)\.$/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pin 2: Main hall, you were here' })).toBeVisible()

    // A pin and its row in the list pick the same spot.
    await page.getByRole('button', { name: 'Pin 3: Rust corner' }).click()
    await expect(spots.getByRole('button', { name: /Rust corner/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('is a way back for a registered player', async ({ page }) => {
    await register(page, 'Ada')
    await page.getByRole('button', { name: 'Leave' }).click()
    await page.goto('/map')
    await expect(page.getByRole('heading', { name: 'Map' })).toBeVisible()
    await page.getByRole('button', { name: 'Main menu' }).click()
    await expect(titleMenu(page)).toBeVisible()
  })

  for (const size of [{ width: 320, height: 568 }, { width: 430, height: 932 }]) {
    test(`fits a ${size.width}x${size.height} screen`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('/map')
      await expect(page.getByRole('list', { name: 'Spots' })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width)
    })
  }
})
