import { expect, test } from '@playwright/test'
import { continueButton, hub, startFight, winFight } from './support.ts'

test.describe('the hub', () => {
  test('shows a visitor the dungeons, sealed, the ranking and the ways on', async ({ page }) => {
    await page.goto('/hub')
    await expect(hub(page)).toBeVisible()
    await expect(page.getByRole('link', { name: /New here/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Show details$/ })).toHaveCount(4)
    await expect(page.getByRole('region', { name: 'Leaderboard' }).getByRole('listitem').first()).toContainText('Ana')

    // A visitor has faced no boss: each spot goes by its own name until its boss is fought.
    await page.getByRole('button', { name: /^Cafe, boss not yet faced/ }).click()
    const card = page.getByRole('region', { name: 'Chosen dungeon' })
    await expect(card.getByRole('heading', { name: 'Cafe' })).toBeVisible()
    await expect(card).toContainText('boss unrevealed · sealed')
    await expect(card.getByRole('link', { name: 'Scan to claim' })).toBeVisible()

    await page.getByRole('link', { name: 'Dungeons' }).click()
    await expect(page.getByRole('heading', { name: 'Dungeons' })).toBeVisible()
    await page.getByRole('link', { name: 'Hub', exact: true }).click()
    await expect(hub(page)).toBeVisible()
    await page.getByRole('link', { name: 'Camp' }).click()
    await expect(page).toHaveURL(/\/camp$/)
    await page.goBack()
    await page.getByRole('link', { name: 'All ranks' }).click()
    await expect(page).toHaveURL(/\/leaderboard$/)
  })

  test('shows a player the flag they have just captured', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()
    await expect(hub(page)).toBeVisible()

    await expect(page.getByLabel('Flags you hold: 1 of 5')).toBeVisible()
    // The card opens on the spot that was scanned last: the booth, whose boss is IntelliJ IDEA, drawn as the Twin Dragons.
    const card = page.getByRole('region', { name: 'Chosen dungeon' })
    await expect(card.getByRole('heading', { name: 'Twin Dragons', exact: true })).toBeVisible()
    await expect(card).toContainText('You hold it')
    await expect(page.getByRole('button', { name: /flag held by you, you are here/ })).toBeVisible()
    await expect(page.locator('.hub__feed')).toContainText('Ada')
    await expect(page.locator('.hub__feed')).toHaveAttribute('data-tone', 'mine')

    await page.getByRole('link', { name: /^My profile/ }).click()
    await expect(page).toHaveURL(/\/profile$/)
  })

  // The smallest phone, a common one and a large one.
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 800 }, { width: 430, height: 932 }]) {
    test(`fits a ${size.width}x${size.height} screen`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('/hub')
      await expect(page.getByRole('button', { name: /Show details$/ })).toHaveCount(4)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width)
      // The scan shortcut is on screen without scrolling.
      await expect(page.getByRole('link', { name: 'Scan rune' })).toBeInViewport({ ratio: 1 })
      // Every name on the map is inside it.
      const map = (await page.locator('.hub__map').boundingBox())!
      for (const label of await page.locator('.hub__label').all()) {
        const box = (await label.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(map.x)
        expect(box.x + box.width).toBeLessThanOrEqual(map.x + map.width)
      }
    })
  }
})
