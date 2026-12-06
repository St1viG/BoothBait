import { expect, type Page, test } from '@playwright/test'
import { campPlayer, fillRegistration, hub } from './support.ts'

/** Registers without fighting, which is all the Camp needs, and opens it. */
async function openCamp(page: Page) {
  await page.goto('/register')
  await fillRegistration(page, 'Ada')
  await expect(page).not.toHaveURL(/\/register/)
  await page.goto('/camp')
  await expect(campPlayer(page, 'Ada')).toBeVisible()
}

test.describe('the Camp', () => {
  test('switches between its tabs, and the address keeps the tab', async ({ page }) => {
    await openCamp(page)
    await expect(page.getByRole('tab', { name: 'Trophies', selected: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Trophy shelf' })).toBeVisible()
    // The mock counts no stats, so every boss is still a secret.
    await expect(page.getByRole('img', { name: 'Empty mount, boss not yet faced' }).first()).toBeVisible()

    await page.getByRole('tab', { name: 'Ranks' }).click()
    await expect(page).toHaveURL(/\/camp\?tab=ranks$/)
    await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Ada' })).toHaveAttribute('data-me', 'true')

    // The arrow keys move along the tabs.
    await page.getByRole('tab', { name: 'Ranks' }).press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Stats', selected: true })).toBeFocused()
    await expect(page.getByRole('heading', { name: 'Your chronicle' })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Your chronicle' })).toBeVisible()

    await page.getByRole('link', { name: 'Back to the hub' }).click()
    await expect(hub(page)).toBeVisible()
  })

  test('makes a Flex card to save', async ({ page }) => {
    await openCamp(page)

    await page.getByRole('button', { name: 'Flex' }).click()
    const dialog = page.getByRole('dialog', { name: 'Your flex card' })
    await expect(dialog.getByRole('img', { name: 'Trophy card of Ada' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()

    const download = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'Save image' }).click()
    expect((await download).suggestedFilename()).toBe('Ada-trophies.png')
    await expect(dialog.getByRole('status')).toHaveText('Card saved for your friends')

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  })

  test('shows a visitor the ranks only', async ({ page }) => {
    await page.goto('/camp?tab=trophies')
    await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
    await expect(page.getByRole('tablist')).toHaveCount(0)
    await expect(page.getByText(/registration code at the JetBrains booth/)).toBeVisible()
  })
})
