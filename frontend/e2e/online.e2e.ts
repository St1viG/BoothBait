import { expect, test } from '@playwright/test'
import { continueButton, hub, question, SHORT_JOIN_MS, titleMenu, winFight } from './support.ts'

// The online demo: the dev server builds the app with VITE_GAME_MODE=online, against the mock.
// The query sets the mock's join window and keeps bots away, as `scanLink` does for the venue. The
// mock reads it when the page loads, so every page the test opens by address carries it.
const mockQuery = `mockJoinMs=${SHORT_JOIN_MS}&mockBots=0`

test('a visitor picks a name, taps a spot, wins its flag, and never meets a scanner', async ({ page }) => {
  await page.goto(`/?${mockQuery}`)
  await expect(titleMenu(page)).toBeVisible()
  await expect(page.getByText('Not an official JetBrains product')).toBeVisible()

  // A visitor who taps a spot is asked for a name first.
  await page.goto(`/hub?${mockQuery}`)
  await expect(hub(page)).toBeVisible()
  await expect(page.getByRole('link', { name: /Pick a name to play/ })).toBeVisible()
  await page.getByRole('button', { name: /^Cafe, boss not yet faced/ }).click()
  const card = page.getByRole('region', { name: 'Chosen dungeon' })
  await card.getByRole('button', { name: 'Claim' }).click()

  // A name is all it takes.
  await expect(page.getByLabel('Your name')).toBeVisible()
  await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await page.getByLabel('Your name').fill('Visitor')
  await page.getByRole('button', { name: 'Play' }).click()
  await expect(hub(page)).toBeVisible()

  // No scanner anywhere on the Hub.
  await expect(page.getByRole('link', { name: /scan/i })).toHaveCount(0)

  await page.getByRole('button', { name: /^Cafe, boss not yet faced/ }).click()
  await card.getByRole('button', { name: 'Claim' }).click()
  await expect(page.getByRole('timer', { name: 'The fight starts in' })).toBeVisible()
  await expect(page.getByText('Anyone who taps this spot')).toBeVisible()
  await expect(question(page, 1)).toBeVisible()
  await winFight(page)

  // No email prompt after the first fight: an offer to save the account with Google instead.
  await continueButton(page).click()
  await expect(page.getByText('Save your progress with Google')).toBeVisible()
  await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue with Google (mock)' }).click()
  await expect(hub(page)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Chosen dungeon' })).toContainText('You hold it')
  await expect(page.getByLabel('Flags you hold: 1 of 5')).toBeVisible()

  // The Dungeons fight by tap too, and the Camp asks for no email.
  await page.getByRole('link', { name: 'Dungeons' }).click()
  await expect(page.getByRole('heading', { name: 'Dungeons' })).toBeVisible()
  await expect(page.getByRole('link', { name: /scan/i })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^(Claim|Steal|Fight) / }).first()).toBeVisible()
  await page.goto(`/camp?tab=stats&${mockQuery}`)
  await expect(page.getByRole('heading', { name: 'Your email' })).toHaveCount(0)
  await expect(page.getByText('Saved with Google')).toBeVisible()
  await expect(page.getByRole('link', { name: /scan|rune/i })).toHaveCount(0)

  // Another device: the app forgets who it was, and the saved player signs back in with Google.
  // (The mock keeps its players in this browser's storage, so it stands for the same server.)
  await page.evaluate(() => window.localStorage.removeItem('bb.token'))
  await page.goto(`/register?${mockQuery}`)
  await expect(page.getByRole('heading', { name: 'Played before?' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign in with Google (mock)' }).click()
  await expect(hub(page)).toBeVisible()
  await expect(page.getByLabel('Flags you hold: 1 of 5')).toBeVisible()
  await expect(page.getByRole('link', { name: /Visitor/ }).first()).toBeVisible()
})

test('signing in with a Google account nobody saved says so', async ({ page }) => {
  await page.goto(`/register?${mockQuery}`)
  await page.getByRole('button', { name: 'Sign in with Google (mock)' }).click()
  await expect(page.getByRole('alert')).toContainText('No player is saved with this Google account yet')
})

test('the rules tell an online visitor to tap, not to scan', async ({ page }) => {
  await page.goto('/how-to-play')
  const rules = page.getByRole('region', { name: 'The rules' })
  await expect(rules).toContainText('Pick a name')
  await expect(rules).not.toContainText(/scan/i)
})
