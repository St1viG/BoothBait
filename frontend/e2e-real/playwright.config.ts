import { defineConfig, devices } from '@playwright/test'

// The apps in real browsers against the real Go server. Each test file starts a stack of its own
// (see `stack.ts`): its own server on a free port, its own database and its own Vite in front of
// it, so the files can run side by side and no game state leaks from one to another.
export default defineConfig({
  testDir: '.',
  // Not `*.spec.ts` or `*.test.ts`: Vitest would pick those up.
  testMatch: '*.e2e.ts',
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  // The tests of a file share one game and run in order; the files do not share anything.
  fullyParallel: false,
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    viewport: { width: 390, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } }],
})
