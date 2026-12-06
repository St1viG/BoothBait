import { expect, type Page, test } from '@playwright/test'
import { continueButton, register, scanLink, titleMenu } from './support.ts'

/** Answers the browser's question about the compass, as a player would on a phone that asks. */
const answerCompass = (page: Page, answer: 'granted' | 'denied') =>
  page.addInitScript((value) => {
    Object.assign(DeviceOrientationEvent, { requestPermission: () => Promise.resolve(value) })
    // The emulated phone reports a screen turned sideways; a player's is upright.
    Object.defineProperty(screen.orientation, 'angle', { get: () => 0 })
  }, answer)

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
    // The result and the email prompt are seen first; either would stand in front of the map.
    await continueButton(page).click()
    await page.getByRole('button', { name: 'Later' }).click()
    await expect(titleMenu(page)).toBeVisible()
    await page.goto('/map')
    await expect(page.getByRole('heading', { name: 'Map' })).toBeVisible()
    await page.getByRole('button', { name: 'Main menu' }).click()
    await expect(titleMenu(page)).toBeVisible()
  })

  test('points from the last scanned spot to a chosen one, and turns with the compass', async ({ page }) => {
    await answerCompass(page, 'granted')
    // The top of this venue's map faces north.
    await page.route('**/assets/maps/venue.json', (route) => route.fulfill({ json: { topHeading: 0 } }))
    await page.goto(scanLink('pycharm-hall'))
    await expect(page.getByRole('heading', { name: 'Register at our booth first' })).toBeVisible()
    await page.goto('/map')
    await expect(page.getByText('Pick another spot to see which way it is.')).toBeVisible()

    // The café is right of the main hall and lower.
    await page.getByRole('list', { name: 'Spots' }).getByRole('button', { name: /Cafe/ }).click()
    await expect(page.getByText('Cafe is right on the map.')).toBeVisible()
    const arrow = page.locator('.bb-guide__arrow')
    await expect(arrow).toHaveAttribute('data-angle', '107')
    await expect(arrow).toBeInViewport()

    await page.getByRole('button', { name: 'Turn the arrow with my compass' }).click()
    await expect(page.getByText('Waiting for the compass…')).toBeVisible()
    // The phone faces east (alpha counts the other way round), so the café is a little to the right of ahead.
    await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 270, absolute: true })))
    await expect(arrow).toHaveAttribute('data-angle', '17')
    await expect(page.getByText('Cafe is ahead.')).toBeVisible()
  })

  test('keeps the arrow as on the map for a venue without a heading or a phone without a compass', async ({ page }) => {
    await answerCompass(page, 'granted')
    await page.goto(scanLink('pycharm-hall'))
    await expect(page.getByRole('heading', { name: 'Register at our booth first' })).toBeVisible()
    await page.goto('/map')
    await page.getByRole('button', { name: 'Pin 4: Cafe' }).click()
    await expect(page.getByText('Cafe is right on the map.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Turn the arrow with my compass' })).toHaveCount(0)

    // The calibration page offers the compass even so, and says when there is none.
    await page.goto('/map?calibrate')
    await page.getByRole('button', { name: 'Turn the arrow with my compass' }).click()
    await expect(page.getByText('This phone gives no compass reading, so the arrow stays as on the map.')).toBeVisible()
  })

  test('says so when the player refuses the compass', async ({ page }) => {
    await answerCompass(page, 'denied')
    await page.goto('/map?calibrate')
    await page.getByRole('button', { name: 'Turn the arrow with my compass' }).click()
    await expect(page.getByText('The compass was not allowed, so the arrow stays as on the map.')).toBeVisible()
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
