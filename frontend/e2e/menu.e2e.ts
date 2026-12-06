import { expect, test } from '@playwright/test'
import { continueButton, hub, openProfile, startFight, titleMenu, winFight } from './support.ts'

test.describe('the title menu', () => {
  test('opens the hub, the rules and the leaderboard, and comes back', async ({ page }) => {
    await page.goto('/')
    await expect(titleMenu(page)).toBeVisible()
    await expect(page.getByRole('link', { name: 'My profile' })).toHaveCount(0)

    await page.getByRole('link', { name: 'START' }).click()
    await expect(page).toHaveURL(/\/hub$/)
    await expect(hub(page)).toBeVisible()
    // The phone's back button works.
    await page.goBack()
    await expect(titleMenu(page)).toBeVisible()

    await page.getByRole('link', { name: 'How to play' }).click()
    await expect(page.getByRole('heading', { name: 'How to play' })).toBeVisible()
    await page.getByRole('button', { name: 'Main menu' }).click()

    await page.getByRole('link', { name: 'Leaderboard' }).click()
    await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
    await expect(page.getByRole('listitem').first()).toBeVisible()
    await page.getByRole('button', { name: 'Main menu' }).click()
    await expect(titleMenu(page)).toBeVisible()
  })

  test('opens its doors on START and walks through them to the hub', async ({ page }) => {
    await page.goto('/')
    const door = page.locator('.title-menu__door')
    await expect(door).toHaveAttribute('data-frame', '0')

    await page.getByRole('link', { name: 'START' }).click()
    // The doors move while the menu is still there, and its buttons no longer answer.
    await expect(door).not.toHaveAttribute('data-frame', '0')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('.title-menu__bottom')).toHaveAttribute('inert')
    await expect(page.locator('.title-menu')).toHaveAttribute('data-door', 'entering')

    await expect(page).toHaveURL(/\/hub$/)
    await expect(page.locator('.menu-arrival')).toBeHidden()
    // Coming back finds the doors closed again.
    await page.goBack()
    await expect(door).toHaveAttribute('data-frame', '0')
    await expect(page.locator('.title-menu')).toHaveAttribute('data-door', 'closed')
  })

  test('goes straight to the hub for a player who asked for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.getByRole('link', { name: 'START' }).click()
    await expect(page).toHaveURL(/\/hub$/, { timeout: 1000 })
    await expect(page.locator('.menu-arrival')).toHaveCount(0)
  })

  // The smallest and a large phone, and one held sideways.
  for (const size of [{ width: 320, height: 568 }, { width: 430, height: 932 }, { width: 844, height: 390 }]) {
    test(`fits a ${size.width}x${size.height} screen`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('/')
      await expect(titleMenu(page)).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width)

      const title = (await titleMenu(page).boundingBox())!
      const start = (await page.getByRole('link', { name: 'START' }).boundingBox())!
      // The sign is on the screen and above the buttons.
      expect(title.y).toBeGreaterThan(0)
      expect(title.y + title.height).toBeLessThan(start.y)
      // The picture covers the menu: no bare strip at any edge.
      const art = (await page.locator('.title-menu__art').boundingBox())!
      const menu = (await page.locator('.title-menu').boundingBox())!
      expect(art.y).toBeLessThanOrEqual(menu.y + 1)
      expect(art.y + art.height).toBeGreaterThanOrEqual(menu.y + menu.height - 1)
      expect(art.width).toBeGreaterThanOrEqual(menu.width - 1)
    })
  }

  test('leads a registered player to their profile', async ({ page }) => {
    await startFight(page, 'Ada')
    await winFight(page)
    await continueButton(page).click()
    await page.getByRole('button', { name: 'Later' }).click()
    // The map behind the Hub has the way to the main menu.
    await page.getByRole('link', { name: 'Dungeons' }).click()
    await page.getByRole('button', { name: 'Main menu' }).click()

    await openProfile(page)
    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible()
    await page.getByRole('button', { name: 'Main menu' }).click()
    await expect(titleMenu(page)).toBeVisible()
  })
})
