import { expect, type Page, test } from '@playwright/test'

// The admin panel against its own in-memory mock (`src/features/admin/mockAdmin.ts`),
// on a laptop screen. Every test gets a fresh page, so a fresh mock.
test.use({ viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false })

async function logIn(page: Page, tab = ''): Promise<void> {
  await page.goto(`/admin?mock=1${tab ? `#${tab}` : ''}`)
  await page.getByLabel('Admin password').fill('admin')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible()
}

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Admin sections' }).getByRole('button', { name, exact: true })

test('refuses a wrong password, then logs in and out', async ({ page }) => {
  await page.goto('/admin?mock=1')
  await page.getByLabel('Admin password').fill('nope')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Wrong password.')

  await logIn(page)
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByLabel('Admin password')).toBeVisible()
})

test('starts, pauses, resumes, resets and wipes the game', async ({ page }) => {
  await logIn(page)
  const state = page.locator('.bb-admin__state')
  await expect(state).toHaveText('Not started')
  await expect(page.getByRole('button', { name: 'Pause' })).toBeDisabled()

  await page.getByRole('button', { name: 'Start' }).click()
  await expect(state).toHaveText('Running')
  await expect(page.getByText('Next flag reset at')).toBeVisible()

  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(state).toHaveText('Paused')
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(state).toHaveText('Running')
  await expect(page.getByText('Resumed; flags and cooldowns were cleared')).toBeVisible()

  await page.getByRole('button', { name: 'Reset map' }).click()
  await expect(page.getByText('Map reset: flags and cooldowns cleared, points kept')).toBeVisible()

  const wipe = page.getByRole('button', { name: 'Wipe game' })
  await expect(wipe).toBeDisabled()
  await page.getByLabel(/Type WIPE to confirm/).fill('WIPE')
  await wipe.click()
  await expect(state).toHaveText('Not started')
})

test('adds, pairs, edits and deletes a POI, and shows the booth code', async ({ page }) => {
  await logIn(page, 'pois')
  await expect(page.getByRole('img', { name: 'Booth registration code' })).toBeVisible()

  await page.getByRole('button', { name: 'Add a POI' }).click()
  await page.getByLabel('Id', { exact: true }).fill('main-stage')
  await page.getByLabel('Name').fill('Main stage')
  await page.getByLabel('Boss').selectOption('clion')
  await page.getByRole('button', { name: 'Save' }).click()
  const row = page.getByRole('row').filter({ hasText: 'main-stage' })
  await expect(row).toContainText('CLion')

  await row.getByRole('button', { name: 'Pair tablet' }).click()
  await expect(row.locator('.bb-admin__code')).toHaveText(/^[A-Z0-9]{6}$/)

  await row.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Boss').selectOption('')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(row).toContainText('none')

  page.once('dialog', (dialog) => void dialog.accept())
  await row.getByRole('button', { name: 'Delete' }).click()
  await expect(row).toHaveCount(0)
})

test('places a new spot by tapping the map, and gives it a hint', async ({ page }) => {
  await logIn(page, 'pois')
  await page.getByRole('button', { name: 'Add a POI' }).click()
  await page.getByLabel('Id', { exact: true }).fill('roof')
  await page.getByLabel('Name').fill('Roof')
  await page.getByLabel('Hint').fill('Up the back stairs')

  const map = page.getByRole('group', { name: 'Place the spot on the map' })
  // The size of the area inside the border, which is what a tap and the pins are measured in.
  const size = await map.evaluate((element) => ({ width: element.clientWidth, height: element.clientHeight }))
  await map.click({ position: { x: size.width / 4, y: (size.height * 3) / 4 } })
  await expect(page.getByLabel('Map position across (0 to 1)')).toHaveValue('0.25')
  await expect(page.getByLabel('Map position down (0 to 1)')).toHaveValue('0.75')

  await page.getByRole('button', { name: 'Save' }).click()
  const row = page.getByRole('row').filter({ hasText: 'roof' })
  await expect(row).toContainText('Up the back stairs')
  await expect(row).toContainText('0.25, 0.75')
})

test('refuses a second booth with the server message', async ({ page }) => {
  await logIn(page, 'pois')
  await page.getByRole('button', { name: 'Add a POI' }).click()
  await page.getByLabel('Id', { exact: true }).fill('booth-two')
  await page.getByLabel('Name').fill('Second booth')
  await page.getByLabel('Kind').selectOption('booth')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toHaveText('Another POI is already the booth.')
})

test('saves settings in their units, and blocks bad values', async ({ page }) => {
  await logIn(page, 'settings')
  const join = page.getByLabel('Join window (seconds)')
  await expect(join).toHaveValue('15')
  await join.fill('20')
  await page.getByRole('button', { name: 'Add a crit' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved. Running rounds keep their old settings.')).toBeVisible()

  // Another tab and back loads the config fresh from the mock.
  await tab(page, 'Schedule').click()
  await tab(page, 'Settings').click()
  await expect(page.getByLabel('Join window (seconds)')).toHaveValue('20')
  await expect(page.getByLabel('From stacks')).toHaveCount(3)

  await page.getByLabel('Player health').fill('0')
  await expect(page.getByText('Player health: at least 1')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled()
})

test('schedules a time of peace and the game end', async ({ page }) => {
  await logIn(page, 'schedule')
  await page.getByRole('button', { name: 'Add a time of peace' }).click()
  await expect(page.getByText('30 min')).toBeVisible()
  await page.getByLabel('The game ends at').fill('2030-06-01T18:00')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved.')).toBeVisible()
})

test('configures a prize and shows who would win it', async ({ page }) => {
  await logIn(page, 'prizes')
  await expect(page.getByText('No prizes saved yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Add a prize' }).click()
  await expect(page.getByText('Prize for place 1: give it a name')).toBeVisible()
  await page.getByLabel('Prize', { exact: true }).fill('JetBrains hoodie')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved.')).toBeVisible()
  // Saving reloads the standings at once, without waiting for their 30 s refresh.
  await expect(page.getByRole('heading', { name: 'Place 1: JetBrains hoodie' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'wins now' })).toBeVisible()
})

test('shows live stats per POI', async ({ page }) => {
  await logIn(page, 'stats')
  await expect(page.getByText('23 players')).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: 'Hall B' })).toBeVisible()
})

test('checks a question pool before replacing it', async ({ page }) => {
  await logIn(page, 'pools')
  const clion = page.getByRole('row').filter({ hasText: 'clion' })
  await clion.getByRole('button', { name: 'Open' }).click()
  await expect(page.getByText('Sample CLion question 1?')).toBeVisible()

  const json = page.getByLabel('Pool JSON')
  await json.fill('{ "bossId": "pycharm" }')
  await expect(page.getByText('bossId is "pycharm", but this is the pool of "clion"')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Replace pool' })).toBeDisabled()

  const question = (id: number, difficulty: number) => ({
    id: `clion-${id}`,
    difficulty,
    prompt: `New question ${id}?`,
    answer: 'Yes',
    wrong: ['No'],
  })
  await json.fill(JSON.stringify({ bossId: 'clion', bossName: 'CLion', questions: [question(1, 1), question(2, 2), question(3, 3)] }))
  await expect(page.getByText('Looks good: 1 easy, 1 medium and 1 hard questions.')).toBeVisible()
  await page.getByRole('button', { name: 'Replace pool' }).click()
  await expect(page.getByText('Replaced. New rounds use the new questions.')).toBeVisible()
  await expect(page.getByText('New question 2?')).toBeVisible()
  await expect(clion).toContainText('1')
})

test('keeps the open tab and the session across a reload', async ({ page }) => {
  await logIn(page)
  await tab(page, 'Live stats').click()
  await expect(page).toHaveURL(/#stats$/)
  await page.reload()
  await expect(page.getByText('23 players')).toBeVisible()
  await expect(tab(page, 'Live stats')).toHaveAttribute('aria-current', 'page')
})
