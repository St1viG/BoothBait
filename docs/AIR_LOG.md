# JetBrains Air log

The challenge requires building the game with JetBrains Air and showing how it was used in the demo. Add an entry whenever an agent finishes a piece of work, while it is fresh.

For each entry, write:

- **When and which agent:** time, agent and model.
- **Task:** what the agent was asked to do.
- **Result:** what it produced, and the branch, worktree or commit.
- **Review:** what the team checked, changed or rejected, and why.

Each heading reads `date, task, agent`. Entries follow the order in which the agents finished.

## Entries

### 2026-12-05, docs review, Claude (Opus 5.5) in Air

- **Task:** review the rules in `docs/features/` for gaps, then write down the decisions on group fights, solo losses, pause and reset.
- **Result:** listed uncovered scenarios and contradictions; updated `docs/features/`, `docs/FEATURES.md`, `docs/FINDINGS.md` and `docs/HANDOFF.md` on branch `docs/group-fight-rules`.
- **Review:** the team chose the group fight, solo loss and pause rules; the remaining open questions are listed in the feature files.

### 2026-12-05, docs review (2), Claude (Opus 5.5) in Air

- **Task:** review the docs again after a teammate's changes, fix the mismatches, and write down the team's answers on refused scans, leaving a fight, pause, prizes and round escalation.
- **Result:** updated `docs/features/`, `docs/FEATURES.md`, `docs/FINDINGS.md` and `docs/HANDOFF.md` on `main`.
- **Review:** the team answered each open scenario; the remaining open questions are listed in the feature files.

### 2026-12-05, claims tracking, Claude (Sonnet 5.5) in Air

- **Task:** track which files are being worked on, claim C0, C1, DA5 and DA6, and make updating that state a rule.
- **Result:** added `docs/IN_PROGRESS.md`, added the rule to `CLAUDE.md` and marked the four tasks in `ROADMAP.md` on `main`.
- **Review:** not reviewed yet.

### 2026-12-05, C1, Claude (Sonnet 5.5) in Air

- **Task:** implement C1 (dev setup) in a new git worktree, with tests, and open a pull request.
- **Result:** a Go server with `/health` and its tests, a Vite proxy with Vitest tests, and a CI workflow, on branch `feat/c1-dev-setup` in worktree `.claude/worktrees/c1-dev-setup`.
- **Review:** the team chose the proxy paths and Vitest and left CI to the agent. The pull request is not reviewed yet.

### 2026-12-05, roadmap tracks, Claude (Opus 5.5) in Air

- **Task:** split the roadmap tracks between the three team members, given the tasks St1viG had already claimed.
- **Result:** added track owners and the reasons for the split to `docs/IN_PROGRESS.md`, named the owners in `ROADMAP.md` and added a handoff note, on `main`.
- **Review:** not reviewed yet.

### 2026-12-05, DA6, Claude (Sonnet 5.5) in Air

- **Task:** implement DA6 (particles, UI elements, fonts, optional sound) in a new git worktree, with tests, and open a pull request.
- **Result:** fonts, a placeholder theme and icons, four UI components, particle effects with a canvas player, a preview page and Vitest tests, on branch `feat/da6-assets` in worktree `.claude/worktrees/da6-assets`. Checking the preview in a headless browser showed broken font ligatures, which the agent fixed.
- **Review:** the team chose the fonts, asked for a small kit besides the assets, skipped sound and kept the art style for later. The pull request is not reviewed yet.

### 2026-12-05, DA5, Claude (Sonnet 5.5) in Air

- **Task:** implement DA5 (boss, player and flag sprites with frame data) in a new worktree, with tests, a passing build and a pull request.
- **Result:** a packer that turns single frame PNGs into sprite sheets, placeholder sheets, tests and a sprite workflow on branch `feat/da5-sprites` (worktree `.claude/worktrees/da5-sprites`). A planning subagent reviewed the design first and found that the open C1 pull request already adds CI.
- **Review:** St1viG asked for placeholders while generating the real art in parallel, chose single frame PNGs as input, the boss style, five player colors and CI, and approved the plan. The code is not reviewed yet.

### 2026-12-05, C0, Claude (Sonnet 5.5) in Air

- **Task:** implement C0 (API contract and shared types) in a new git worktree, asking the questions needed, with tests, and open a pull request.
- **Result:** `docs/API.md`, the `backend/internal/model/` package (settings, question file format, wire types, saved state), TypeScript types generated from it and checked by tests, and a sample question file, on branch `feat/c0-api-contract` in worktree `.claude/worktrees/c0-contract`. One planning sub-agent reviewed the design.
- **Review:** the team decided on a cutoff before a time of peace or the game end, cancelling running fights, two resets, a shared admin password, stacks resetting on wrong or missed answers, one fight at a time and own-pace questions, and approved the plan. The pull request is not reviewed yet.

### 2026-12-05, FE1, Claude (Sonnet 5.5) in Air

- **Task:** implement FE1 (API client, WebSocket client, mock server and store for the player app), with tests, in its own git worktree so another agent can work in the main checkout at the same time.
- **Result:** REST and WebSocket clients, a mock server that plays whole fights, a reducer-based store with React hooks, and 91 tests, in `.claude/worktrees/fe-player` (detached, pushed to `main`).
- **Review:** not reviewed yet.

### 2026-12-05, DA4, Claude (Opus 5.5) in Air, five subagents

- **Task:** write one question pool per boss (CLion, RustRover, PyCharm, IntelliJ IDEA, WebStorm), 30 questions per difficulty, about 80% on the language and 20% on IDE features.
- **Result:** five files in `backend/data/questions/`, 90 questions each, on branch `feat/da4-questions`. The agents ran the snippets they could (Python, JavaScript with Node, TypeScript with `tsc --strict`, C and C++ with clang, Java on JDK 25); Rust and Kotlin snippets were checked by hand.
- **Review:** the lead agent read every question. It replaced `intellij-idea-073`, whose answer depended on a JDK optimisation that the spec allows but does not require. Still to do: run the Go pool check, and have a teammate play a few rounds of each.

### 2026-12-05, DA1, Claude (Opus 5.5) in Air

- **Task:** build the POI tablet page: pairing, rotating QR code, round forming with countdown and player count, fight in progress, paused and closed states.
- **Result:** `frontend/src/features/tablet/` and the `/tablet` route on branch `feat/da1-tablet`, using FE1's API client and WebSocket transport, with fake data (`?mock=1`) and 26 tests. Adds the `uqr` dependency for drawing QR codes.
- **Review:** not reviewed by the team yet.

### 2026-12-05, FE2 to FE7 and FE-QA, Claude (Sonnet 5.5) in Air, with three sub-agents

- **Task:** build the rest of the player app (FE2 to FE7: shell, registration, scan results, battle, result, email and profile), then check it in parallel with three agents, each in its own worktree: one drives it in a headless browser and polishes it for phones, one reviews the client and store for races and bugs, one tests that the mock and the client follow the API contract.
- **Result:** FE2 to FE7 on `main`, with 268 tests; the agents' commits follow on `main`.
- **Review:** not reviewed yet; the agents' reports are summarized in `docs/HANDOFF.md` when they finish.

### 2026-12-05, BE1, Claude (Sonnet 5.5) in Air, with one planning sub-agent

- **Task:** implement BE1 (HTTP router, WebSocket hub, token middleware and config) in a new git worktree, asking the questions needed, with tests, and open a pull request.
- **Result:** `backend/internal/api/` and the new server entry point, with tests, on branch `feat/be1-api` in worktree `.claude/worktrees/be1-api`.
- **Review:** the team chose handlers on service interfaces, the WebSocket library and configuration from environment variables, and approved the plan after a planning agent had reviewed the design. The pull request is not reviewed yet.

### 2026-12-05, BE5, Claude (Sonnet 5.5) in Air

- **Task:** implement BE5 (combat math) in a new git worktree, with tests, and open a pull request.
- **Result:** the `backend/internal/boss/` package with table and fuzz tests, on branch `feat/be5-combat-math` in worktree `.claude/worktrees/be5-combat`. Also restored the lost heading of the C0 entry above.
- **Review:** St1viG chose BE5 as the next task. The rules came from the C0 contract; the agent chose to round grown damage down and to report the health actually taken. The pull request is not reviewed yet.

### 2026-12-05, BE4, Claude (Sonnet 5.5) in Air

- **Task:** implement BE4 (quiz engine) in a new git worktree, with tests, and open a pull request.
- **Result:** `backend/internal/quiz/` on branch `feat/be4-quiz-engine` (worktree `.claude/worktrees/be4-quiz`). On the way it found that the IntelliJ IDEA sprite used another boss id than the contract, and fixed that on branch `fix/sprite-boss-id` (pull request #5).
- **Review:** St1viG chose to start BE4 before the contract review is done, decided that the correct answer is never shown, and asked for the sprite fix as its own pull request. The code is not reviewed yet.

### 2026-12-05, BE7, Claude (Sonnet 5.5) in Air

- **Task:** implement BE7 (flags and scoring) in a new git worktree, with tests, and open a pull request.
- **Result:** `game.Ledger` in `backend/internal/game/` (flags, passive points, fight settlement, cooldowns) with tests, on branch `feat/be7-flags-scoring` in worktree `.claude/worktrees/be7-scoring`.
- **Review:** St1viG chose BE7 and decided that leaving during the join window costs nothing. The pull request is not reviewed yet.

### 2026-12-05, I4-FE, Claude in Air (agent and model not recorded: the heading was lost in a merge)

- **Task:** prepare roadmap task I4 (restart and reconnect) on the player-app side with the mock: a switchable restart in the mock, a check that the store and screens recover in each case, tests with fake timers, and a test plan for real phones.
- **Result:** `bbMock.restart()` and `bbMock.goOffline()` in the mock, 36 new tests, one fix in the store (first snapshot of a connection wins, clock samples reset on a clock jump), and the plan in `docs/FINDINGS.md`. Worked in its own worktree (`.claude/worktrees/i4`) because another agent was changing `frontend/package.json` in the main checkout.
- **Review:** not reviewed yet. The agent chose `cancelReason: null` for a cancelled restart, since the contract has no reason for it, and sends the cancelled result by the snapshot only.

### 2026-12-05, E1, Claude (Sonnet 5.5) in Air

- **Task:** E1, hosting and backups as files only: a Caddyfile, compose file, Dockerfiles, backup and smoke scripts in `deploy/`, and `docs/DEPLOY.md`. No backend code.
- **Result:** the files above. Checked: `docker compose config`, shell syntax, `backup.sh` against a stand-in `sqlite3`, `smoke.sh` against a local fake server. Not checked: image builds, `caddy validate`, `shellcheck`, the real `sqlite3` (no Docker engine running, and the sandbox refused to run downloaded binaries).
- **Review:** not reviewed yet.

### 2026-12-05, E3, Claude (Sonnet 5.5) in Air

- **Task:** write the demo material from the repo (a 5 minute script, a slide outline, measured facts, questions and answers, known gaps) and tidy this log.
- **Result:** `docs/DEMO.md`, measured at `fb2fb00` in a clean worktree so other tasks' uncommitted work did not skew the counts. The agent ran the frontend (415 tests) and art (63 tests) suites; there was no Go toolchain on the machine, so the Go tests are counted, not run. In this log it named the task in every heading and resolved leftover merge conflict markers (the I4 entry had lost its heading, which it could only restore without agent and model). While writing the Q&A it found that the mock and `frontend/src/lib/bosses.ts` still use the boss id `intellij`, not `intellij-idea`.
- **Review:** not reviewed yet.

### 2026-12-05, DA2, Claude (Opus 5.5) in Air

- **Task:** build the venue display: leaderboard, venue map with flag holders, message feed, a live view of a fight, and the game status.
- **Result:** `frontend/src/features/display/`, `leaderboard/` and `map/`, served at `/display`, on branch `feat/da2-display` (stacked on DA1 for `main.tsx`). Includes a seeded simulation of the venue for `?mock=1` and tests for every part.
- **Review:** not reviewed by the team yet. The layout was checked only through tests, not yet on a real screen.

### 2026-12-05, DA3, Claude (Opus 5.5) in Air

- **Task:** build the DungeonMaster admin panel: login, game controls, POIs and tablet pairing, every setting, schedule, prizes, live stats and question pools.
- **Result:** `frontend/src/features/admin/`, served at `/admin`, on branch `feat/da3-admin` (stacked on DA2). Includes an in-memory admin server for `?mock=1`, a client-side question pool check, and tests.
- **Review:** not reviewed by the team yet. The panels were checked through tests and type checks, not yet by clicking through them in a browser.

### 2026-12-05, Claude (Sonnet 5.5) in Air

- **Task:** FE-E2E: turn the manual browser check of the player app into Playwright tests that run in CI against the mock.
- **Result:** `frontend/e2e/` with 31 tests (scan, fight, profile) and its README, `npm run e2e`, a separate `e2e` CI job, and `?mockJoinMs=` / `?mockBots=0` for the mock. All pass locally in about 20 s, and 124 of 124 in a repeated run with 2 workers.
- **Review:** not reviewed yet. The job has not run on GitHub yet.

### 2026-12-05, Claude (Sonnet 5.5) in Air

- **Task:** make BE1 meet the backend checklist of `docs/DEPLOY.md`: unknown `/api/` paths, the rate limit behind a proxy, and where logs go.
- **Result:** the three fixes with tests, on branch `fix/be1-deploy-checklist` in worktree `.claude/worktrees/be1-api`.
- **Review:** St1viG asked for the fixes. The pull request is not reviewed yet.

### 2026-12-05, Claude (Sonnet 5.5) in Air

- **Task:** audit the player app for performance and accessibility on a mid-range phone profile (Slow 4G, 4x CPU) with Lighthouse and a throttled browser run, and fix what was found, in its own git worktree.
- **Result:** four commits on `main` (`bcfc0ff`, `28f6d52`, `1186d83`, `ce30543`): lazy screens with the fight warmed up during the join countdown, the mock server loaded on demand, first paint 992 ms to 436 ms, layout shift 0.099 to 0.009, sprites drawn 8 ms after the fight screen instead of 147 ms, contrast and screen reader fixes, seven new test files, among them a theme contrast guard (540 tests, 31 browser tests still passing). Measurement scripts in `docs/perf/`; the table is in `docs/FINDINGS.md`. It also found that `main.tsx` ships the admin, display and tablet pages to every phone (23 kB gzipped); that file is held by DA1 to DA3, so it was reported with a patch, not changed.
- **Review:** not reviewed yet. Two of the agent's own mistakes were caught on the way: a first attempt to stop a headless browser with `taskkill /IM chrome.exe` was refused because it would have closed the user's browsers, and a splash screen that made the page 190 ms slower was found by measuring and fixed.

### 2026-12-05, I3-DA, Claude (Opus 5.5) in Air

- **Task:** the part of I3 that needs no backend: look at the display on real screen sizes, make it run all day on a TV, check it against BE1's WebSocket hub, and write the test plan for real fights.
- **Result:** branch `feat/i3-display`: a one-screen layout scaled to the screen width, readable digits, kiosk mode, a live count of fights, and the plan in `docs/NOTES.md`. Screenshots at 1280x720, 1920x1080 and 3840x2160 came from headless Chrome against `?mock=1`.
- **Review:** not reviewed yet. The agent found the page scrolled past the screen at 1080p, the pixel font misread digits, and the fight count lagged; all three are fixed.

### 2026-12-05, Claude (Sonnet 5.5) in Air

- **Task:** implement BE3 (players) in a new git worktree, asking the questions needed, with tests, and open a pull request.
- **Result:** `backend/internal/player/`, a registry and the service behind BE1's `Players` interface, on branch `feat/be3-players` in worktree `.claude/worktrees/be3-players`.
- **Review:** St1viG chose the scope and decided on registration at any time, unverified emails and cancelled fights counting. The pull request is not reviewed yet.

### 2026-12-05, I2-DA, Claude (Opus 5.5) in Air

- **Task:** the admin side of I2 before BE8 and BE11: click through every admin tab in a real browser, check the panel against BE1's admin routes, and write the test plan for the real backend.
- **Result:** branch `feat/i2-admin`: 10 Playwright tests in `frontend/e2e/admin.e2e.ts`, two fixes they found (select labels, prize standings after a save), and the plan in `docs/NOTES.md`.
- **Review:** not reviewed yet.

### 2026-12-05, BE6, Claude (Sonnet 5.5) in Air

- **Task:** build the round lifecycle: join window, refused scans, fights, deaths, leaving, the first kill and cancellation, in its own git worktree, with tests and a pull request.
- **Result:** `game.Rounds` in `backend/internal/game/round*.go`, built on BE4, BE5 and BE7 and fitting BE1's `api.Rounds` and WebSocket hub, with timer tests on a fake clock (`testing/synctest`), on branch `feat/be6-round-lifecycle`. Not wired into the server, which waits for BE3, BE8, BE9 and the settings and POIs.
- **Review:** St1viG chose this task after BE7, asked for first, turned out to be merged already, and decided the two open rules: the first handled of two equal kills wins, and a restart forgets open rounds. The code is not reviewed yet.

### 2026-12-05, BE9, Claude (Sonnet 5.5) in Air

- **Task:** implement BE9 (QR codes and tablet pairing) in a new git worktree, asking the questions needed, with tests, and open a pull request.
- **Result:** `backend/internal/qr/` with signed rotating codes, the fixed booth code, tablet pairing and the tablet snapshot, `QR_SECRET` in the server config and the deployment files, on branch `feat/be9-qr-tokens` in worktree `.claude/worktrees/be9-qr`.
- **Review:** St1viG decided on a fixed booth code and a secret from the environment, and added the tablet snapshot to the task. The pull request is not reviewed yet.

### 2026-12-05, BE8, Claude (Sonnet 5.5) in Air

- **Task:** build the game clock: flag reset, pause and resume, times of peace, the game end and passive points, in its own git worktree, with tests and a pull request.
- **Result:** `game.Clock` in `backend/internal/game/clock*.go`, the gate of BE6's rounds and publishing through BE1's hub, with schedule tests on a fake clock and a race test of admin against players, on branch `feat/be8-game-clock`. One field added to `model.GameRecord`. Not wired into the server.
- **Review:** St1viG decided the four open rules: the reset clock restarts, downtime earns nothing, resuming ends a time of peace early, and the game ends by schedule only and can be reopened. A test caught a skipped fight cutoff, and re-reading the early resume showed it would have ignored a time of peace scheduled right after; both were fixed. The code is not reviewed yet.

### 2026-12-05, BE10, Claude (Sonnet 5.5) in Air

- **Task:** build the leaderboard and prizes: ranking with shared places, time spent at each place, prize winners with ties and double winners decided, and the stats, with tests, in an isolated worktree.
- **Result:** `game.Leaderboard` in `backend/internal/game/leaderboard.go`, pushed straight to `main`, with tests for ties, pauses, double winners, restore and wipe. It fits `*player.Registry`, `*game.Clock` and `*game.Rounds` as they are and is not wired into the server yet.
- **Review:** the tie and double winner rules are the agent's proposals, written in `docs/FINDINGS.md`; the team has not reviewed them.

### 2026-12-05, BE11a, Claude (Sonnet 5.5) in Air

- **Task:** build the state that nobody implemented yet: the settings and the POIs that `game`, `qr` and `player` each declare an interface for and that BE11 (the admin API) has to edit, in `backend/internal/venue/`, with tests, pushed straight to `main`.
- **Result:** `venue.Settings` (validation of every setting with sane bounds, listeners, a hook for the saver) and `venue.Venue` (POIs with `invalid_poi`, `unknown_boss`, `booth_exists` and `poi_busy`, the admin list, a default booth, restore and export). Compile-time checks in `wired_test.go` against `game.Venue`, `game.Settings`, `qr.Venue`, `qr.Settings`, `player.Venue`, `quiz.Library`, `qr.Tablets` and `qr.Codes`, and a test that wires the real `qr` parts to it.
- **Review:** the choices in `docs/FINDINGS.md` (BE11a) are the agent's own; the team has not reviewed them.

### 2026-12-05, BE2, Claude (Sonnet 5.5) in Air

- **Task:** build the persistence of the game state in `backend/internal/store/`: SQLite without CGO, atomic save and load of `model.State`, schema versions, a debounced saver and a backup, with tests, and decide what a restart does to rounds and passive points.
- **Result:** `store.Open`, `OpenMemory`, `Save`, `Load`, `Backup`, `Saver` and a migration list, pushed straight to `main`, with tests for round trips, rollback after each table, migration, restart, backup and the saver on a fake clock. It is not wired into `cmd/server` yet.
- **Review:** both open rules were already decided by St1viG (rounds are forgotten, downtime pays nothing), so the agent only recorded them; the wiring list in `docs/HANDOFF.md` is not reviewed yet.

### 2026-12-05, BE11, Claude (Sonnet 5.5) in Air

- **Task:** build the admin API and its auth in `backend/internal/api/admin*.go`: every route of `docs/API.md`'s admin section, with the parts it needs behind small interfaces, tested with fakes, pushed straight to `main`.
- **Result:** login with a rate limit and expiring tokens, config, the five game actions, POIs, pairing codes, question pools, stats and prizes, with tests for auth, every error code, the order of calls and secrets in the log. A test with the real settings, venue, pool library and tablets, and compile-time checks that the real parts fit. Not wired into `cmd/server` yet.
- **Review:** the choices in `docs/FINDINGS.md` (BE11) are the agent's own; the team has not reviewed them.

### 2026-12-05, BE12, Claude (Sonnet 5.5) in Air

- **Task:** build the display API: the feed of events, the display snapshot, `GET /api/display`, the live pushes and the choice of the fight to stream, with tests, in an isolated worktree, pushed straight to `main`.
- **Result:** `game.Feed` (`backend/internal/game/feed.go`: a bounded ring, a wrapper around the hub that writes events from what the game already announces) and the display API (`backend/internal/api/display.go`, `display_featured.go`), with tests on the real `Clock` and `Rounds` in a fake-time bubble and on a real hub with display, player and tablet sockets. Neither is wired into `cmd/server` yet.
- **Review:** the rule for the streamed fight and the wording of the feed are the agent's proposals, in `docs/FINDINGS.md` (BE12); the team has not reviewed them.

### 2026-12-05, BE-WIRE, Claude (Sonnet 5.5) in Air

- **Task:** plug every finished backend service into `backend/cmd/server`: config, startup from the saved game, the order the parts need, goroutines, saving, shutdown, a test over HTTP and WebSocket with a restart, and a real run of the server and of the Vite proxy.
- **Result:** `cmd/server` now serves the whole API (`app.go`, `adapters.go`, `main.go`) and saves through a `store.Saver`. `DB_PATH` and `QUESTIONS_DIR` are in `api.Config`. `wired_test.go` plays a game through the real handler and a restart; the built server was driven with curl-style requests and killed without a clean shutdown, and the player, score and flag were still there. No contract mismatch found; no browser was used.
- **Review:** the choices in `docs/FINDINGS.md` (BE-WIRE) are the agent's own; the team has not reviewed them.

### 2026-12-05, I1-E2E, Claude (Sonnet 5.5) in Air

- **Task:** Playwright tests of the player app, display, tablet and admin panel against the real Go server and a Vite proxy, without the mock.
- **Result:** `frontend/e2e-real/` with `npm run e2e:real`: a journey file (admin, tablet pairing and QR, booth registration, wins and a loss, display, pause and resume, a group fight) and a restart file (restart on the same database, dropped server, offline banner). All but the last scan-refusal test were seen passing; no frontend/backend mismatch was found, only the small notes in `docs/HANDOFF.md`. No CI job yet; no real phone.
- **Review:** the tests encode the agent's reading of the current wording; the team has not reviewed them.

### 2026-12-05, FE8, Claude (Sonnet 5.5) in Air

- **Task:** make the player app's fight feel better: particles placed on the boss and the player, synthesized sound with a mute button, short vibrations, the shared health bar; no new tests (the user said they come later).
- **Result:** the particles and the health bars were already wired by FE5/FE6, so the work was placing the bursts on the sprites, `lib/sound.ts` (seven sounds from oscillators and noise), `lib/haptics.ts`, a sound button on the join, battle and result screens, ticks for the last seconds of the join window and of a question, and two icons (`sound`, `mute`). Build, lint, type check and the 549 existing tests pass; nothing was added to the tests.
- **Review:** how it looks and sounds was not checked by eye or by ear; the volume, pitches and the button's place are the agent's choices.

### 2026-12-05, POLISH-1, Claude (Sonnet 5.5) in Air

- **Task:** four small player-facing fixes from the I1-E2E notes: the feed names the spot of a capture, the expired-code text, "Later" on the email prompt kept across a reload, and a quicker sign that the network is gone. No new tests (the user said they come later).
- **Result:** all four done in four commits; two existing assertions changed to the new feed text and one listener count. Checks pass (Go vet and short tests, type check, lint, build, 549 frontend tests). The app was only served once with `?mock=1`; no browser was used, so none of it was seen on a screen.
- **Review:** the wording and the choice to keep the socket on an `offline` event are the agent's; the team has not reviewed them.

### 2026-12-05, TEST-MODE, Claude (Sonnet 5.5) in Air

- **Task:** a test mode for playing without logging in or typing a name, as often as wanted, in its own git worktree, with tests and a pull request.
- **Result:** `?test=1` on the dev server (`frontend/src/features/test/`): a ready player, a menu of spots, the real question pools, no cooldown, holder block or email prompt; three new options of the mock. Unit tests and a browser test. The production build leaves it out. On the way, the mock's IntelliJ IDEA id was fixed to `intellij-idea`.
- **Review:** St1viG chose browser only over a server switch; the rest of the choices in `docs/FINDINGS.md` (TEST-MODE) are the agent's own. The code is not reviewed yet.

### 2026-12-05, SCANNER, Claude (Sonnet 5.5) in Air

- **Task:** add the QR scanner page of a design mockup to the player app for phones, in its own git worktree, with tests and a pull request.
- **Result:** `/scanner` in the player app (`frontend/src/features/scanner/`, decoding with `jsqr`), a button to it on the welcome page, profile, refused scan and failed link, unit tests and `e2e/scanner.e2e.ts` with a canvas for a camera. Branch `feat/qr-scanner`.
- **Review:** St1viG chose to leave out the mockup's "Enter code manually". Leaving out its Silkscreen font and the places of the button are the agent's choices. Seen in headless Chromium only, not on a phone.

### 2026-12-05, UI-FIGHT, Claude (Sonnet 5.5) in Air

- **Task:** add the team's boss fight design mockup to the player app.
- **Result:** the fight screen rebuilt after it, the Storm Wizard packed as the WebStorm boss, the cave backdrop and the Silkscreen font added; branch `feat/boss-fight-layout`.
- **Review:** St1viG chose five hearts for the player's health, no player sprite, and the same screen for every boss. Pull request review is still open.

### 2026-12-05, TITLE-MENU, Claude (Sonnet 5.5) in Air

- **Task:** put the exported title menu mockup into the player app for mobile phones, in its own git worktree.
- **Result:** the menu as the home screen, a placeholder map, How to play and Leaderboard screens, a profile button, unit and browser tests, on branch `feat/title-menu`. Frontend build, lint, 568 unit tests, 47 browser tests on the mock and 12 against the real server passed. Screenshots showed the sign pushed off the screen although the first tests passed; the layout and the test were fixed. After merging the QR scanner: 591 unit tests and 50 browser tests passed; on the real server the group fight test failed once and passed in three reruns.
- **Review:** St1viG chose who sees the menu, a placeholder map behind START, both extra screens and the title. The profile button, the texts and the fit to other screen sizes are the agent's own; not yet reviewed.

### 2026-12-06, STATIC-QR, Claude (Sonnet 5.5) in Claude Code

- **Task:** let spot QR codes be printed for the demo, in its own git worktree, with tests and a pull request.
- **Result:** the `STATIC_QR` server setting and the `spotcodes` command, with Go tests, on branch `feat/static-qr`.
- **Review:** St1viG chose an opt-in setting over always fixed codes, and a pull request. Pull request review is still open.

### 2026-12-06, MAP-HERE, Claude (Sonnet 5.5) in Air

- **Task:** let players find the spots: a map on the phone that shows where they are, and an easier way for the admin to place spots.
- **Result:** after discussing GPS and motion tracking, a hint per spot, tap-to-place in the admin panel and the map behind START with the last scanned spot, on branch `feat/player-map`. Backend checks, frontend build, lint, 608 unit tests, 55 browser tests on the mock and 12 against the real server passed.
- **Review:** St1viG chose a text hint, tap-to-place without upload, and the order: this first, then a compass arrow. The numbered pins and the list under the map are the agent's own; not yet reviewed.

### 2026-12-06, FLAG-PAGE, Claude (Sonnet 5.5) in Claude Code

- **Task:** build the "Flag captured" page from the exported design mockup and wire it into the app, in its own git worktree.
- **Result:** the page, its backdrop, unit and browser tests, on branch `feat/flag-captured`. Checked with screenshots of headless Chromium at three phone sizes. Most of the session's time went into rerunning the flaky browser tests against the real server.
- **Review:** St1viG chose real fight data over the mockup's bonuses and the map behind "To the hub". Pull request review is still open.

### 2026-12-06, UI-FIGHT-2, Claude (Sonnet 5.5) in Claude Code

- **Task:** bring the fight screen up to the updated export of its design mockup, in its own git worktree.
- **Result:** the boss's name on its health bar, the timer beside the hearts, a bigger boss with a floor shadow, new cave shading and the Twin Dragons name, on branch `feat/fight-layout-v2`. Frontend build, lint, 613 unit tests and 12 browser tests against the real server passed (one failed in the first run and passed in the next). Of 55 browser tests on the mock 54 passed; the map test "is a way back for a registered player" failed on some runs here and also on untouched `main` under load.
- **Review:** not yet reviewed. Keeping five hearts, the number without a total, no "Next" button and the code font in the answers follows the first version.

### 2026-12-06, MAP-ARROW, Claude (Sonnet 5.5) in Air

- **Task:** an arrow on the phone map from the last scanned spot to a chosen one, turning with the phone's compass.
- **Result:** the arrow with words and the spot's hint, the compass on a tap, `venue.json` for the map's heading and `/map?calibrate`, on branch `feat/map-arrow`. The browser tests use made-up compass readings; no real phone was tried. Repeating the map tests showed that a test of the previous pull request passed only by timing, and it was fixed.
- **Review:** St1viG asked for this after the map. The heading file and the calibration address are the agent's own choices; not yet reviewed.

### 2026-12-06, DEFEAT-PAGE, Claude (Sonnet 5.5) in Claude Code

- **Task:** replace the generic panel after the boss kills the player with a page of its own, in its own git worktree.
- **Result:** the defeat page, a layout shared with "Flag captured", unit and browser tests, on branch `feat/defeat-page`. Frontend build, lint, 636 unit tests, 59 browser tests on the mock and 12 against the real server passed. Screenshots showed the sound button over the title on short phones; the skull now stays there and keeps the title below it.
- **Review:** St1viG chose a design by the agent, the winning boss as the picture, only deaths, and the buttons of the capture page. The words and colours are the agent's own; not yet reviewed.
### 2026-12-06, DOOR-OPENING, Claude (Sonnet 5.5) in Claude Code

- **Task:** update the title menu with the door-opening animation of a new design export, in its own git worktree.
- **Result:** the animation on START, a smaller lossless title picture, unit and browser tests, on branch `feat/door-opening`. Frontend build, lint, 630 unit tests and 61 browser tests on the mock passed; screenshots of the sequence were checked in headless Chromium.
- **Review:** not yet reviewed.

### 2026-12-06, SAVER-PILEUP, Claude (Sonnet 5.5) in Claude Code

- **Task:** find out why the backend load test failed in CI now and then, and fix it, in its own git worktree.
- **Result:** the cause was a queue of saves in `store.Saver`, found from the log of a failed CI run and a goroutine dump of a local run with two cores; fixed there, with a regression test. Backend checks passed (`go test -race ./...`). The flood of settings saves in the load test is still slow on two cores; that file belongs to I6 and was left alone.
- **Review:** not yet reviewed. St1viG asked for the investigation and the fix; the remaining slowness was not asked about.
### 2026-12-06, HUB, Claude (Sonnet 5.5) in Claude Code

- **Task:** build the Hub screen of the design export on live data, in its own git worktree.
- **Result:** the Hub with unit and browser tests, on branch `feat/hub`. Screenshots in headless Chromium showed numbers misread in the pixel font and colliding labels on small phones, which were fixed.
- **Review:** St1viG chose the Hub in front of the venue map, and the mockup's map until their own is made. Pull request review is still open.

### 2026-12-06, WOOD, Claude (Opus 5.5) in Claude Code

- **Task:** bring the player app to the seven "wood" design exports, keeping or dropping features the mockups did not show, in its own git worktree.
- **Result:** the wood kit, title menu, stats contract and integration by the lead agent; four agents in parallel worktrees built the server stats, the Hub with the Dungeons and the venue map, the scanner and the fight with the join and refusal screens, and the results with the Camp and How to play. Merged on `feat/wood-redesign`: Go checks, frontend build, lint, 697 unit tests, 74 browser tests on the mock and 12 against the real server passed; screenshots were checked against the mockups at phone sizes.
- **Review:** St1viG decided the base branch, server stats, keeping the hints and compass, building Flex and dropping manual code entry. Pull request review is still open.

### 2026-12-06, JB-LOGOS, Claude (Sonnet 5.5) in Claude Code

- **Task:** put JetBrains logos in the game as stamps on the paper and engravings on the wood, in its own git worktree.
- **Result:** a `Logo` component with pixel tiles for the company and the five products, used on the title, the fight plank, the result pages, the Dungeons rows and the Camp trophies; unit tests, 34 browser tests and screenshots at phone size.
- **Review:** the placements and the look are Claude's choice; St1viG has not seen them yet. Pull request review is open.

