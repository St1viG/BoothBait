import { defineConfig, devices } from '@playwright/test'

// E2E_PORT lets two checkouts run their tests at the same time without sharing a dev server.
const PORT = Number(process.env.E2E_PORT ?? 5198)

// The player app against the mock server, which runs inside the page: every test has its own
// browser context, so its own mock, and the tests can run side by side.
export default defineConfig({
  testDir: '.',
  // Not `*.spec.ts` or `*.test.ts`: Vitest would pick those up.
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 390, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } }],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --host 127.0.0.1`,
    cwd: '..',
    url: `http://127.0.0.1:${PORT}`,
    env: { VITE_MOCK: '1' },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
