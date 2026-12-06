# End-to-end tests of the player app and the admin panel

[Playwright](https://playwright.dev) drives the player app in headless Chromium on a phone-sized screen (390x800), against the mock server of `src/api/mock/` (see its `README.md`). The mock runs inside the page, so no backend is needed and every test has a mock of its own: the tests run side by side and cannot disturb one another.

## Running

```sh
cd frontend
npm ci
npx playwright install chromium     # once; add --with-deps on a bare Linux machine
npm run e2e                         # all tests
npx playwright test --config e2e/playwright.config.ts scan   # one file, by name
npx playwright test --config e2e/playwright.config.ts --ui    # watch it work
```

`npm run e2e` starts `vite --port 5198 --strictPort` with `VITE_MOCK=1` by itself, and reuses one that is already running on that port outside CI. A failed test leaves a trace in `test-results/`; open it with `npx playwright show-trace <trace.zip>`. CI uploads `test-results/` and `playwright-report/` when the job fails.

`npm test` (Vitest) does not run these: the files are named `*.e2e.ts`, which Vitest does not pick up.

## What is covered

| File | Covers |
|---|---|
| `scan.e2e.ts` | A scan from an unregistered player (a spot: asked to register, expired and unknown codes, no code); every `x-*` refusal of the mock |
| `fight.e2e.ts` | Registration at `/register` (name, email, consent) that starts no fight, the booth stone leading to it, the real 15 s join countdown, leaving the join window, a won fight (the "Flag captured" page and both of its buttons), a lost one (the defeat page), leaving a fight with the warning, a dropped connection ("Connection lost" banner), a pause during a fight (cancelled result) |
| `scanner.e2e.ts` | The in-app scanner at `/scanner`, with a camera that is a canvas showing a QR code: a booth code leads to registration, a foreign code is ignored, a blocked camera is explained |
| `profile.e2e.ts` | The profile on the Camp's stats: the email from registration, the score, rank and flags, the address `/profile` |
| `camp.e2e.ts` | The Camp: its tabs and their address, the arrow keys, the Flex card saved as a picture, a visitor's ranks |
| `hub.e2e.ts` | The Hub: a visitor's view, picking a dungeon, the ways to the map and the ranking and back, a captured flag showing up, and the layout on three phone sizes |
| `menu.e2e.ts` | The title menu: the doors that open on START (and are skipped with reduced motion), START, How to play, Leaderboard (the Camp's ranks) and the way back to the Hub, the layout on small, large and sideways phones, the way to the profile |
| `admin.e2e.ts` | The admin panel at `/admin?mock=1` on a laptop screen (1366x900), against its own mock (`src/features/admin/mockAdmin.ts`, password `admin`): login, game controls, POIs and pairing, settings, schedule, prizes, live stats, question pools, a reload |
| `testmode.e2e.ts` | Test mode at `/?test=1`: a fight from the menu with no sign-up, the same flag fought for again at once, a reload, leaving test mode |

## How the tests steer the mock

- **Link options** (`mockOptionsFromSearch` in `src/api/index.ts`): `?mockJoinMs=3000` shortens the join window and `?mockBots=0` keeps the bots away, so a fight has only the player and ends the way the test plays it. `scanLink()` in `support.ts` adds both; `scanLink(code, { joinMs: null })` keeps the real 15 s. Only one test waits out the real window.
- **`window.bbMock`**: `correctChoice()` plays right or wrong answers (`winFight`, `loseFight`), `dropConnection(ms)` and `setPaused(bool)` cause the trouble.
- **The `x-*` codes** only apply to a registered player, so `scan.e2e.ts` registers first and then opens the scan link on a fresh page load: the mock forgets its rounds on a reload but the player stays signed in.

## Writing a test

- Find things the way a player does: by role and name (`getByRole('heading', ...)`), not by class. The words come from `describeScan.ts`, `describeResult.ts` and the screens, so a change of wording in the app changes a test too.
- Never wait with a fixed sleep: use `expect(...)` and `expect.poll`, which retry.
- Ranks and the other players of the leaderboard come from the mock's fake data: do not assert exact ranks.
- Keep the whole run under 5 minutes, the limit of the CI job.
