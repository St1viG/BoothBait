import { expect, test } from '@playwright/test'
import { Admin } from './api.ts'
import { continueButton, question, winFight } from './fight.ts'
import { Stack } from './stack.ts'

// The online demo as it is deployed: the app on one origin, the Go server on another, with no proxy
// between them. The browser calls the API across origins, so this proves CORS and the WebSocket's
// origin check in a real browser, along with a whole online fight.

let stack: Stack
let answers: Map<string, string>

test.beforeAll(async () => {
  stack = await Stack.start({ online: true })
  const admin = await Admin.login(stack)
  // One correct answer kills the boss, and the join window is short.
  await admin.patchConfig({ rounds: { joinWindowMs: 1_000 }, combat: { bossHealth: 10 } })
  answers = await admin.answerKey()
})

test.afterAll(async () => {
  await stack?.dispose()
})

test('a visitor registers with a name, taps a spot and captures its flag, across origins', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, baseURL: stack.url })
  const page = await context.newPage()
  const apiCalls: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiCalls.push(request.url())
  })
  const sockets: string[] = []
  page.on('websocket', (socket) => {
    // Vite's own socket, for reloads, is not the game's.
    if (new URL(socket.url()).pathname === '/api/ws') sockets.push(socket.url())
  })

  // The game is on by itself: no admin pressed start.
  await page.goto('/register')
  await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0)
  await page.getByLabel('Your name').fill('Visitor')
  await page.getByRole('button', { name: 'Play' }).click()
  await expect(page.getByRole('heading', { name: 'Hub' })).toBeVisible()

  await page.getByRole('button', { name: /^CLion, boss not yet faced/ }).click()
  await page.getByRole('region', { name: 'Chosen dungeon' }).getByRole('button', { name: 'Claim' }).click()
  await expect(question(page, 1)).toBeVisible()
  await winFight(page, answers)
  await continueButton(page).click()
  await expect(page.getByRole('region', { name: 'Chosen dungeon' })).toContainText('You hold it')

  // Every API call went to the server's own origin, not through the page's.
  expect(apiCalls.length).toBeGreaterThan(0)
  for (const url of apiCalls) expect(url.startsWith(`${stack.serverUrl}/api/`), url).toBe(true)
  // And the live connection was opened on the server's host, which accepted the page's origin.
  expect(sockets).toContain(`${stack.serverUrl.replace(/^http/, 'ws')}/api/ws`)
  await context.close()
})
