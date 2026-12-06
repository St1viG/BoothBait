import { expect, type Page, test } from '@playwright/test'
import { encode } from 'uqr'
import { scanLink, titleMenu } from './support.ts'

/** Stands a canvas showing a QR code of `text` in for the phone's camera. */
async function pointCameraAt(page: Page, text: string): Promise<void> {
  const { data, size } = encode(text, { ecc: 'M', border: 4 })
  await page.addInitScript(
    ({ data, size }) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 480
        const context = canvas.getContext('2d')!
        const draw = () => {
          context.fillStyle = '#fff'
          context.fillRect(0, 0, 480, 480)
          context.fillStyle = '#000'
          const cell = Math.floor(480 / size)
          data.forEach((row, y) => row.forEach((dark, x) => dark && context.fillRect(x * cell, y * cell, cell, cell)))
        }
        draw()
        // A canvas stream sends a picture only when the canvas is drawn on.
        setInterval(draw, 100)
        return canvas.captureStream()
      }
    },
    { data, size },
  )
}

/** From the title menu: START leads to the map, which has the scanner's button. */
async function openScanner(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'START' }).click()
  await page.getByRole('button', { name: 'Scan a rune stone' }).click()
}

test('scanning the booth code from the map leads to registration', async ({ page, baseURL }) => {
  await pointCameraAt(page, new URL(scanLink('booth'), baseURL).href)
  await page.goto('/')
  await openScanner(page)
  await expect(page.getByLabel('Your name')).toBeVisible()
})

test('a code that is not of the game is ignored, and the player can go back', async ({ page }) => {
  await pointCameraAt(page, 'https://example.com/menu')
  await page.goto('/')
  await openScanner(page)
  await expect(page.getByText('That is not a BoothBait code')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(titleMenu(page)).toBeVisible()
})

test('a blocked camera is explained, with the way around it', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })
  await page.goto('/scanner')
  await expect(page.getByRole('alert')).toContainText('The camera is blocked')
  await expect(page.getByText("can also be scanned with your phone's camera app")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})
