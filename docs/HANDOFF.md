# Handoff

## 2026-12-05

- Still planning. The game design is written up in `docs/FEATURES.md` and `docs/features/`, and decisions are in `docs/FINDINGS.md`. No game code yet.
- Next: settle the remaining open questions (squad joining, squad question timing, time of peace), then fill in `ROADMAP.md`.

## 2026-12-05 (rules update)

- Game rules updated in `docs/FEATURES.md` and `docs/features/`: capture rules, 1 minute rounds, per-POI cooldown, 3 hour flag reset, QR refresh, saving state and admin settings. Reasons are in `docs/FINDINGS.md`.
- Next: answer the remaining open questions, especially the squad capture rule and what happens when a round times out, then fill in `ROADMAP.md`.
- Log agent work in `docs/AIR_LOG.md` as you go; the demo must show how Air was used.

## 2026-12-05 (round rules)

- Squad fights are gone: a round has up to 5 players racing on their own, and only the fastest kill wins. Flags reset every 2 hours. Details in `docs/features/` and `docs/FINDINGS.md`.
- Still open: whether boss questions also cover IDE features, and whether all players in a round get the same questions.

## 2026-12-05 (group fights, pause and reset)

- Rules for solo and group fights, the 15 second join window, pause and reset are in `docs/features/boss-fight.md` and `docs/features/flags-and-scoring.md`, with reasons in `docs/FINDINGS.md`. The squad questions in the first entry above are settled.
- Still open: whether players who die in a group fight before the win lose points, what a group fight without a kill gives, what happens to running rounds on pause, and whether boss questions also cover IDE features.
- Next: answer those, then fill in `ROADMAP.md`.

## 2026-12-05 (rounds without a time limit)

- Rounds no longer last 1 minute: they end when the boss or every player is dead. Wrong and missed answers cost health only; points are lost only when the boss kills the player, in a solo or a group fight, and a score can go below zero. Admin "round length" setting is gone.
- "Killing the boss is the only way to earn points" now says "in a fight", since held flags also earn passive points.
- Still open: what happens to running rounds on pause or reset, how "first" is measured, and whether boss questions also cover IDE features. Email registration says "once they have points", which may need rewording now that scores can be negative.
- Next: answer those, then fill in `ROADMAP.md`.

## 2026-12-05 (refused scans, leaving, pause and prizes)

- Settled: messages for refused scans (round running or full, not registered, on cooldown, flag holder), leaving a fight for 0 points, cooldown starting when the player is out of the round, questions that never pause, escalating difficulty and damage, pause and time of peace as one thing, prizes by time held on each leaderboard place, and email after the first fight whatever the score. Details in `docs/features/`, reasons in `docs/FINDINGS.md`.
- Still open: how "first" is measured, same questions for everyone, the escalation numbers, what the admin reset button resets, running rounds on pause or reset, when the game ends, and whether boss questions also cover IDE features.
- All work goes on `main`; the `docs/group-fight-rules` branch was merged and deleted.
- Next: answer those, then fill in `ROADMAP.md`.

## 2026-12-05 (leaving, fight time and questions)

- Settled: leaving a fight is always allowed but costs the same points as dying; fight time is measured by the server from round start to the killing answer and decides both "first" and "faster than the holder"; all players in a round get the same questions in the same order.
- Still open: ties in fight time, the escalation numbers, what the admin reset button resets, running rounds on pause or reset, when the game ends, and whether boss questions also cover IDE features.
- Next: answer those, then fill in `ROADMAP.md`.

## 2026-12-05 (roadmap)

- `ROADMAP.md` is filled in: a short Phase 0 contract (C0, C1), then three tracks (backend, player app, display/admin/content) whose tasks own separate folders, so people and agents can work at once on `main`.
- Next: whoever owns the backend does C0 first; the art tasks (DA5, DA6) can start right away. Open questions that block tasks are listed at the end of the roadmap.

## 2026-12-05 (C1, dev setup)

- C1 is done on branch `feat/c1-dev-setup`, which goes into `main` through a pull request. The server serves `/health`, Vite forwards `/api/` and `/health` to it, and CI runs on pull requests.
- For C0: put all endpoints and the WebSocket under `/api/`.
- For BE1: routing is in `newHandler` in `backend/cmd/server/main.go`; move it to `internal/api/` and keep `/health`.

## 2026-12-05 (track owners)

- Tracks assigned in `docs/IN_PROGRESS.md` and `ROADMAP.md`: St1viG has the backend (with C0, C1, DA5, DA6), dejooo23 the player app (FE1 to FE7), Mihailo Mitrovic the tablets, display, admin and question pools (DA1 to DA4).
- Next: St1viG finishes C0. Until then the other two can only read the rules; once it lands, dejooo23 starts FE1 and FE2, and Mihailo Mitrovic starts DA1 to DA4.

## 2026-12-05 (DA6, UI kit, particles and fonts)

- DA6 is done on branch `feat/da6-assets`, which goes into `main` through a pull request. Run `npm run dev` and open `/kit.html` to see it.
- Still to do: the art style (St1viG, later). Restyling is described in `frontend/src/assets/ui/README.md`. Sound was skipped.
- For FE3 to FE7 and DA1 to DA3: import from `src/components/ui/index.ts` and `src/components/particles/index.ts`, and wrap screens in the `bb-root` class. Put `<ParticleCanvas ref={...} />` inside a positioned element and call `burst('hit')` on the ref.
- `package.json` and its lockfile were copied from C1's pull request (#1) to share its Vitest setup. C1 and DA6 both append to the session notes, so whichever merges second has to keep both sets of entries.

## 2026-12-05 (DA5, sprites)

- Branch `feat/da5-sprites` adds a sprite packer in `art/`, placeholder sheets for five bosses, five player colors and the flag, tests and a `Sprites` workflow. `art/README.md` explains how to add art and how to read `sheet.json`.
- Next for DA5: St1viG puts the generated frames in `art/frames/<name>/`, runs `npm run build` and `npm test` in `art/`, and checks off the real art points in `docs/IN_PROGRESS.md`. DA5 stays unchecked in `ROADMAP.md` until then.
- Boss sprites are at `bosses/<bossId>/`, with the contract's boss ids (IntelliJ IDEA is `intellij-idea`; it was first shipped as `intellij`, so frames saved in `art/frames/intellij/` move to `art/frames/intellij-idea/`). Player colors are `red`, `blue`, `green`, `yellow` and `purple`.
- For FE5, DA1 and DA2: load `/assets/sprites/<sprite>/sheet.json` and read rows and frame counts from it, because they change when real art arrives.

## 2026-12-05 (C0, API contract)

- C0 is written on branch `feat/c0-api-contract`, which goes into `main` through a pull request. It stays unchecked until all three have reviewed it.
- The contract is `docs/API.md`. The types are in `backend/internal/model/`, and `frontend/src/types/api.gen.ts` is generated from them: after changing a Go type, run `cd backend && go test ./internal/model -update`.
- For FE1 and the DA screens: import types from `src/types`. `ServerMessage` narrows by `type`, and the WebSocket and every endpoint are under `/api/`.
- For the BE tasks: use `model.Routes`, `model.NewMessage`, `model.APIError` with `ErrorCode.Status()`, `model.ParseQuestionPool` and `model.State`. BE1 still has to pick a WebSocket library; C0 added no dependencies.
- For DA4: the format is in `backend/data/questions/README.md`. Check a file with `cd backend && go test -count=1 ./internal/model -run ShippedQuestionPools`.
- To check in the review: C0 chose the limit of 20 characters for usernames, how stacks turn into crits (`critTiers`), and all combat and points defaults, which are placeholders for I5.
- Still open: see the end of `ROADMAP.md` and "Not decided yet" in `docs/API.md`.

## 2026-12-05 (FE1, API client, mock and store)

- FE1 is done: `src/api/` (REST client for every endpoint, WebSocket client, mock server) and `src/store/` (reducer, store, React hooks). Work happens in a detached git worktree (`.claude/worktrees/fe-player`) and goes to `main` with `git push origin HEAD:main`, so no branch is created.
- For FE3 to FE7 and the DA screens: wrap the app in `GameProvider`, read with `useGame(selector)`, act with `useGameActions()`, count down with `useServerNow()`. Create a backend with `createBackend({ getToken })`; DA screens can use `createApiClient({ getToken })` with their own token. Mock usage is in `frontend/src/api/mock/README.md`; test fixtures are in `src/store/fixtures.ts`.
- The mock does not serve tablet and admin endpoints; Mihailo Mitrovic can extend `src/api/mock/server.ts` for them through dejooo23 (the folder belongs to FE1 until FE tasks are done).
- Next: FE2 (app shell) and then FE3 to FE7.

## 2026-12-05 (DA4, question pools)

- Branch `feat/da4-questions` has the five pools, 90 questions each (30 per difficulty, 72 on the language, 18 `topic: ide`). IntelliJ IDEA has 10 Kotlin questions; WebStorm has 20 TypeScript ones.
- Not yet run: `cd backend && go test -count=1 ./internal/model -run ShippedQuestionPools`. Go was not installed; a Node script that mirrors `QuestionPool.Validate` passed. Run the Go check before merging.

## 2026-12-05 (DA1, POI tablet)

- Branch `feat/da1-tablet` has the tablet page in `frontend/src/features/tablet/`, served at `/tablet`. Without the backend, run `npm run dev` and open `/tablet?mock=1`.
- For dejooo23: `main.tsx` now picks the tablet page for `/tablet` before making the player store; the player app is unchanged.
- For the backend: the tablet needs `POST /api/tablet/pair` and the `tablet` role on the WebSocket; it never calls `GET /api/tablet`.
- Next for the DA track: DA2 (venue display), then DA3 (admin panel).

## 2026-12-05 (DA2, venue display)

- Branch `feat/da2-display` has the display at `/display`; it is stacked on `feat/da1-tablet`, so merge DA1 first. Without the backend, run `npm run dev` and open `/display?mock=1`.
- For the backend (BE12): the display needs the `display` role on the WebSocket with `display.snapshot`, `round.updated`, `question`, `answer.result`, `flag.captured`, `feed.event` and `game.updated`. `featuredRoundId` may stay null.
- Still to do: look at it on a real big screen, and swap the grid for a floor plan once `public/assets/maps/` has one.
- Next for the DA track: DA3 (admin panel).

## 2026-12-05 (FE2 to FE7, player app screens)

- FE2 to FE7 are done against the mock: shell and routing (`src/pages/`), registration, scan results and join countdown, battle, result, email and profile (`src/features/`). Open the app with `?mock=1`, then `/scan?code=booth` registers and starts a fight; the scan codes and the `window.bbMock` switches are in `frontend/src/api/mock/README.md`.
- The screen is chosen in `src/pages/screens.ts` from the game state; its tests list the rules.
- Not checked yet: the screens on a real phone and against the real backend (I1), and the art: the sprites are St1viG's placeholders and the UI is the DA6 kit.
- Open questions this app had to answer for now (see `docs/API.md` "Not decided yet"): leaving during the join window shows "cost nothing"; the answer is not revealed in the UI even if `correctChoice` arrives; the booth code expiring while a name is typed shows "scan again".

## 2026-12-05 (FE-QA: contract conformance)

- The client and the mock are now tested against the contract: `frontend/src/api/contract.test.ts` (every response and message against the types generated from the Go model, the error table and the scan table of `docs/API.md`), `client.http.test.ts` (the REST client against a local HTTP server, every route once) and `mock/content.test.ts` (mock settings against `DefaultConfig()`). The client needed no change; the mock had seven deviations, fixed (display snapshot and feed, `question_closed` during the join window, `retryAt` of a manual pause, shared ranks, name length in code points).
- For St1viG (C0), not decided in `docs/API.md`: does "1 to 20 characters" count code points, UTF-16 units or graphemes (the app counts code points)? Which error wins when a question is closed and the choice is bad (the mock says `question_closed`)? Is answering during the join window `question_closed` (mock) or `not_in_round`? Do equal scores share a rank on the leaderboard as they do in `Profile.rank` (mock: yes)? A manual pause gives `retryAt` null (mock: yes)? The Go server must always send an `APIError` body: a 403, 409 or 410 without one reads as `internal` in the client.
- Limits of the mock: it never raises `bad_request`, `internal`, `too_many_requests` or `invalid_state`, sends no `tablet.snapshot`, and reaches `not_started`, `ended`, `unavailable` and `closing_soon` only through the `x-*` scan codes.

## 2026-12-05 (FE-QA: review of the client and store)

- Fixed and tested: stale snapshots overwriting newer fight data, a rescan wiping the open question, a dead token left in place after a wipe, a tap answering the next question, two timer bugs in the WebSocket client, a screen flash before the result, and form accessibility. Commits `d0c2be4`, `3491cbd`, `a7dbad2`, `cc5f72f`, `8b8c1f5`.
- Known and left alone: the clock offset after a device clock jump, a failed-answer error staying until the next tap, and `ScanEntry` not retrying by itself after a network failure.
- For St1viG (BE1, BE6, C0), please settle: (1) `fight.result` follows `round.updated` (ended) and the last `answer.result` within moments, and is also sent for a cancelled fight: the `finishing` screen relies on it. (2) `Envelope.at`, `PlayerSnapshot.serverTime` and `ScanResult.serverTime` come from one clock that never goes back, even after a server restart: the stale snapshot guard relies on it. (3) Wipe should close the socket with 4401 (now the app copes through the 401 on its refresh). (4) Does a cancelled fight count as the first fight for `needsEmail`? The app sets it after any fight result and the next snapshot corrects it.

## 2026-12-05 (FE-QA: browser check and mobile polish)

- The app was played through in headless Edge against the mock at 390x800, 360x640, 320x568 and landscape: registration, a won, a lost and a left fight, every refusal code, a dropped connection, a pause during a fight and reduced motion. No console errors and no horizontal overflow. Fixes: a scan was ignored while an old result was on screen, focus moves to the heading on a screen change, the "connection lost" banner floats, the fight fits phones 640 px tall, tap targets are at least 44 px, safe-area padding and reduced motion. Commits `e85c774`, `4c8ab2e`, `ca6669f`, `a0d052d`.
- Still open: restoring a fight after a reload can only be tried against the real backend (the mock keeps rounds in memory); `env(safe-area-inset-*)` only works if `frontend/index.html` has `viewport-fit=cover` (add it with the art style work, it is not an FE file); the fourth answer needs a scroll on a 320x568 phone; nothing has been tried on a real phone (I1).
- Next for dejooo23: I1 and I4 once St1viG's BE1 to BE6 land: switch off the mock (it is on only with `?mock=1` or `VITE_MOCK=1`), play real rounds on phones, then restart the server and drop a phone mid-fight.

## 2026-12-05 (BE1, router and WebSocket hub)

- BE1 is done on branch `feat/be1-api`, which goes into `main` through a pull request.
- For BE3, BE6 and BE9: implement the interfaces in `backend/internal/api/services.go` and add them to `api.Deps` in `backend/cmd/server/main.go`. Until then their endpoints answer `internal`, "this is not available yet". Return `model.APIError` values for expected failures, and `unauthorized` only for a token that is not valid.
- No roadmap task owns building the snapshots (`PlayerViews`, `TabletViews`). BE6, which holds the game state, is the natural place.
- Publishing: call the hub after applying a change, in the order of the changes. `ToPlayer`, `ToTablet`, `ToDisplays` and `ToAll` send messages; `Reset` after flags or cooldowns are cleared; `RefreshTablet` when a POI's QR code or round changes; `RevokeTablet` when a POI is unpaired or deleted; `RevokePlayers` after a wipe. Game code can declare its own interface for the methods it needs.
- For BE11 and BE12: edit only `admin*.go` and `display*.go`. Dependencies go in `AdminDeps` and `DisplayDeps`. `withToken`, `readJSON` (give pool uploads a larger limit), `respond` and `newRateLimiter` (for the login) are there to use. The admin password is `server.config.AdminPassword`; without one the admin API answers `admin_disabled`.
- On the player app's questions above: the hub keeps each client's messages in publish order, so (1) is up to BE6. For (2), `Envelope.at` is the server's wall clock (`time.Now`), and services should use it for `serverTime`; nothing stops it going back if the machine's clock is set back. For (3), `RevokePlayers` closes with 4401; whoever builds the wipe must call it. (4) is still open.

## 2026-12-05 (BE5, combat math)

- BE5 is done on branch `feat/be5-combat-math`, which goes into `main` through a pull request. The code is `backend/internal/boss/`.
- For BE6: call `boss.Prepare` for each fighter with the settings the round started with, then `boss.Resolve` for every answered or missed question. Pass the time since the round's `startsAt`: when the answer arrived, or the question's deadline for a miss.
- `Resolve` changes only health and stacks. The fighter's status and fight time stay with the round, and so does making sure one fighter is not resolved from two goroutines at once.
- The values are still placeholders. With them, an unbroken chain kills a 130 health boss in at most 9 answers.

## 2026-12-05 (DA3, admin panel)

- Branch `feat/da3-admin` has the admin panel at `/admin`. It is stacked: merge #9 (DA1), then #11 (DA2), then this. Without the backend, run `npm run dev` and open `/admin?mock=1`; the password is `admin`.
- For the backend (BE11): the panel uses every endpoint under "Admin endpoints" in `docs/API.md`, and `GET /api/display` for the game state.
- Still to do: click through every tab in a browser, and against the real backend in I2.
- The DA track's own tasks (DA1 to DA4) are written; DA4 still waits for the Go pool check.

## 2026-12-05 (BE4, quiz engine)

- BE4 is done on branch `feat/be4-quiz-engine`, which goes into `main` through a pull request. `backend/internal/quiz/` loads the question files, makes each round's sequence of questions and checks answers; `doc.go` shows how to use it.
- For BE6: give every fighter their own `Cursor` from the round's one `Sequence`. Call `Expire` until it returns false at every `Deadline` and before passing on an answer, and stop once the fighter is out. `Result.At` is the time to use for damage growth (BE5).
- For the server startup: nothing in `cmd/server` loads questions yet. Use `quiz.LoadPools(os.DirFS(...))` and `quiz.NewLibrary`. For BE11 and BE2: admin changes go through `Library.Put`, and `Library.Pools` is what to save.
- For dejooo23 (FE1, FE5): the correct answer is now never shown, and `AnswerResult.correctChoice` is always null. The mock in `src/api/mock/server.ts` still sends the index of the right answer and a test there expects it, so the mock needs that change, and no screen may rely on the field.
- Still open: C0 waits for its review, and there are no question files besides `_sample.json` (DA4).

## 2026-12-05 (BE7, flags and scoring)

- BE7 is done on branch `feat/be7-flags-scoring`, which goes into `main` through a pull request. The code is `game.Ledger` in `backend/internal/game/`, which holds flags, scores and cooldowns. It has no lock and reads no clock.
- For BE6: ask `Refusal` on a scan (holder and cooldown only), and call `Finish` once for every player the moment they are out, with the settings the round started with and the current scoring settings. Set `BeforeStart` for a leave during the join window. `Settlement.PreviousFlag` gives the holder time and holder for `FightResult`.
- For BE8: call `PayPassive` regularly while the game runs, and before changing the passive settings. At a pause or the game end, pay up to the instant it began and then stop. On resume only `Clear`; on a flag reset or "reset map" in a running game, `PayPassive` then `Clear`.
- For BE2: restore with `NewLedger`; save `Flags()`, `Cooldowns(now)` and each player's `Score`. `PayPassive` after a restart pays for the downtime too, which is not decided.
- For BE3, BE10 and BE12: scores live in the ledger. `PassiveRate` gives `FlagHolder.passivePointsPerMinute`.

## 2026-12-05 (DA4, Go check)

- The Go check of the five question pools passed while merging #10, so DA4 is done. Playing a few rounds of each pool to find ambiguous questions is still open.

## 2026-12-05 (I4: restart and reconnect, player-app side)

- Done against the mock: `bbMock.restart({ cancelFights, downMs, clockJumpMs })` and `bbMock.goOffline(ms)` (`frontend/src/api/mock/README.md`), and tests with fake timers for a restart that forgets or cancels fights, a phone offline for 5 s and 60 s, `visibilitychange` and `online` wake-ups (`src/store/wake.ts`), and a 401 or 4401 after a wipe (`src/store/gameStore.restart.test.ts`, 28 tests, and 8 on the mock in `src/api/mock/server.test.ts`).
- One fix was needed: the first snapshot of a new socket now replaces the app's state even when the server's clock is behind the events the app has seen, and resets the clock samples if the clock moved by more than 2 s. Everything else already recovered cleanly. Details in `docs/FINDINGS.md`.
- Not done: nothing has been tried against the real backend or on a phone. The hand test plan is in `docs/FINDINGS.md` ("I4 test plan for real phones"); run it once BE1 to BE6 and the player snapshot with `lastResult` exist, then tick I4 in `ROADMAP.md` (it is shared with St1viG, whose side is the server).
- For St1viG: three questions about a restart in `docs/FINDINGS.md` ("For St1viG (BE2, BE6, C0)"): forgotten or cancelled fights (and a `CancelReason` for it), the cancelled result in the first snapshot, and `serverTime` across a restart. BE2 must keep players and tokens, or every phone is signed out.

## 2026-12-05 (E1, hosting and backups)

- E1 is files only: `deploy/` (Caddyfile, compose file, Dockerfiles, `backup.sh`, `smoke.sh`, `.env.example`) and `docs/DEPLOY.md` with the VPS steps, the tunnel for phone tests, the booth QR code and the event day checklist. The backend was not touched. Use: `cd deploy && cp .env.example .env && docker compose up -d --build && sh smoke.sh`.
- For St1viG: "What the backend has to honour" in `docs/DEPLOY.md` is a checklist. Two names are a proposal and not in `docs/API.md`: `DB_PATH` (SQLite file) and `QUESTIONS_DIR` (pools, writable). Say if you want other names; they are set in `deploy/docker-compose.yml` and `deploy/backend.Dockerfile`. Also there: WAL mode and a busy timeout, a WebSocket ping at least every 30 s, a rate limit that is not per IP alone, and the Origin check against `Host` or `PUBLIC_URL`.
- The stack was never built or started: no Docker engine ran here, and `caddy` and `shellcheck` were not available. Before the first real use run `docker compose build`, `caddy validate --config deploy/Caddyfile --adapter caddyfile` (or `docker run --rm -v ./Caddyfile:/etc/caddy/Caddyfile caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile` with the variables set) and `shellcheck deploy/*.sh`. Whether `golang:1.27-alpine` and `node:26-alpine` exist is unchecked.
- Next: a first real deployment (tunnel, then a VPS) once BE1 and BE2 land, for I1. The booth QR code waits for the open question whether the booth's code is fixed.

## 2026-12-05 (E3, demo material)

- `docs/DEMO.md` has the 5 minute script (the game on the mock, then how Air built it), a 10 slide outline with notes, measured facts, a judge Q&A and a "Known gaps" table. The numbers are from commit `fb2fb00`; the commands to repeat them are in the file. Re-measure before presenting, `main` moves every few minutes.
- The demo runs on the mock (`/scan?code=booth&mock=1`, codes in `frontend/src/api/mock/README.md`). When the real server lands, redo the script's part A against it and drop the "mock" warning.
- Go tests were counted, not run: the machine had no Go toolchain. Someone with Go should run `cd backend && go test -count=1 ./...` and put the real number in the "Tests" table.
- Found, not fixed (the task was docs only): the mock (`frontend/src/api/mock/content.ts`) and `frontend/src/lib/bosses.ts` use the boss id `intellij`, while the contract, the questions and the sprite folder use `intellij-idea`. With the real server the app would show "Intellij-idea", and the mock's `idea-lab` boss points at a sprite folder that no longer exists. Owner: the player app (dejooo23).
- `docs/AIR_LOG.md`, `docs/FINDINGS.md` and `docs/HANDOFF.md` had stash conflict markers committed on `main` (from two sessions that both appended at the end); both sides were kept. `docs/AIR_LOG.md` has no entries for DA2, DA3 or for tasks after E1, so the demo's agent counts are a floor.

## 2026-12-05 (FE-E2E, browser tests of the player app)

- The browser check of FE-QA is now repeatable: `cd frontend && npx playwright install chromium && npm run e2e` (31 tests, about 20 s). How it works and how to add a test: `frontend/e2e/README.md`. CI has its own `e2e` job (limit 5 minutes; it uploads the traces when it fails).
- The mock takes `?mockJoinMs=3000&mockBots=0` in the link (`mockOptionsFromSearch` in `src/api/index.ts`), so a test fights alone and does not wait 15 s. One test still waits out the real window.
- If the app's wording changes, the tests that name it change too: they find things by role and visible text (`describeScan.ts`, `describeResult.ts`, the screens).
- Not covered: restoring a fight after a reload (the mock keeps rounds in memory, so only the real backend can), the `/tablet`, `/display` and `/admin` screens, and any browser but Chromium. Once the backend is up (I1, I4), the same tests could run against it with the mock switched off, but they need its own seed data and a way to shorten the join window.
- Question for the team: should the `e2e` job be a required check on pull requests? It is a separate job and can be marked so in the branch protection settings.

## 2026-12-05 (BE1, deployment checklist)

- The BE1 pull request was merged before these fixes, so they follow on branch `fix/be1-deploy-checklist`: unknown `/api/` paths answer an `APIError`, the pairing limit reads `X-Forwarded-For` behind a proxy, and logs go to stdout. The items are ticked in `docs/DEPLOY.md`.
- For dejooo23: the rate limit item stays open there. Behind a tunnel, Caddy passes on the tunnel's address unless it is told to trust the tunnel (`trusted_proxies`).
- For BE11: `newRateLimiter` and `attempt` fit the login too. On the venue's Wi-Fi anyone could use up its attempts, and an admin who cannot log in cannot pause the game.

## 2026-12-05 (FE-PERF: performance and accessibility of the player app)

- Done and on `main` (`bcfc0ff`, `28f6d52`, `1186d83`, `ce30543`): the fight, result, email and profile screens load on demand, the fight's code, sprites and particle textures are fetched during registration and the join countdown, the mock server loads only for `?mock=1`, the fight no longer jumps between questions, questions are read out to screen readers, contrast fixes, and a page that paints before the script runs. Before and after numbers, how they were measured and what was decided are in `docs/FINDINGS.md` ("Performance and accessibility of the player app"); the scripts are in `docs/perf/`.
- Next, biggest win left: **`src/main.tsx` imports the tablet, display and admin pages statically, so every phone downloads the admin panel (23 kB gzipped, 22 % of the first download).** The patch is in `docs/FINDINGS.md`; `main.tsx` is held by DA1 to DA3, so it is for Mihailo Mitrovic, or for dejooo23 once those tasks are done.
- Keep the split working: a test (`src/pages/lazyScreens.test.ts`) fails if anything outside `features/{battle,result,profile}` imports them statically, and another (`src/api/lazyBackend.test.ts`) does the same for the mock. Import `warmBattle` from `features/battle/preload.ts`, never from `features/battle/index.ts`.
- `src/lib/contrast.test.ts` reads `src/assets/ui/theme.css`: whoever restyles the theme (St1viG, DA6) will see it fail when a text, fill or on-fill pair drops under WCAG AA. The border colour (2.5:1 on a panel) is the one known miss; see the list for St1viG in `FINDINGS.md`.
- Not done: a real phone and a real screen reader (I1), long-lived cache headers for the hashed files in `deploy/Caddyfile`, a font subset, one `h1` per screen.
- On Windows, `npm ci` fails with `EPERM` while a `vite preview` of the same folder is running, and `taskkill /IM chrome.exe` closes the user's own browser; `docs/perf/README.md` says how to stop only the processes that were started.

## 2026-12-05 (I3-DA, display on a big screen)

- Branch `feat/i3-display`: the display now fits any landscape or portrait screen without scrolling, and runs as a kiosk (awake, cursor hidden, full screen on a click). Look at it with `npm run dev` and `/display?mock=1`.
- The rest of I3 waits for BE1 (#12), BE6 and BE12; the steps are in `docs/NOTES.md` ("I3: venue display test plan").
- For St1viG: see the I3-DA gotchas in `docs/FINDINGS.md` about the kit's health bar font and BE1's hub.

## 2026-12-05 (BE3, players)

- BE3 is done on branch `feat/be3-players`, which goes into `main` through a pull request. The code is `backend/internal/player/`.
- It is not in `cmd/server` yet. To wire it: `players := player.NewRegistry(saved)`, then `player.NewService(players, player.Parts{...})` as `api.Deps.Players`. `Codes` is BE9's, `Venue` the same one BE6 needs, `Fights` is `*game.Rounds`, and `players` itself is BE6's `Names`.
- Whoever wires it writes `player.Game`: `Scores` from the ledger (`Rounds.WithLedger`), `Flags` from the POIs the player holds, and `Fought` if `Rounds.History()` has a fight of theirs. History includes cancelled fights, but not leaving or a cancellation during the join window, which is no fight yet. `Standing` is called without the registry's lock.
- For the player snapshot (`PlayerViews`, still nobody's): `Service.Profile` gives its profile.
- For BE2: save `Registry.Records()`, filling in each `Score` from the ledger, and restore with `NewRegistry` and `game.NewLedger` from the same records.
- For BE11: a wipe is `Registry.Wipe()` besides what BE6 lists; revoke the players on the hub after it.
- For dejooo23: the server refuses usernames with invisible characters as `invalid_username`.
- BE3 recorded the team's answers in `docs/API.md` and corrected two comments in `backend/internal/model/player.go`.

## 2026-12-05 (I2-DA, admin panel before BE8 and BE11)

- Branch `feat/i2-admin`: `npm run e2e` now also clicks through the admin panel (`e2e/admin.e2e.ts`). Two bugs it found are fixed.
- The rest of I2 waits for BE8 and BE11, and for BE12's `GET /api/display` (the Game tab reads the game state there). The steps are in `docs/NOTES.md` ("I2: admin and clock test plan").

## 2026-12-05 (BE6, round lifecycle)

- BE6 is done on branch `feat/be6-round-lifecycle`, which goes into `main` through a pull request. `game.Rounds` in `backend/internal/game/round*.go` is BE1's `api.Rounds` and publishes through `api.Hub`.
- It is not in `cmd/server` yet. `game.NewRounds` needs `Codes` (BE9), `Names` (BE3), `Gate` (BE8), `Settings` and `Venue` (the POIs; no task clearly owns keeping them, BE11 or BE2), a `quiz.Library`, the hub, a ledger and the saved fight history. Whoever has the last of them wires it up.
- `Rounds` calls those parts while holding its lock: they must not call back, and nobody may call `Rounds` while holding a lock they take.
- For BE3: after creating a player at the booth, call `Rounds.Join(player, booth)`. `Rounds.Player` gives the snapshot's round, question and `lastResult`; `History` tells whether someone has fought.
- For BE8: change what `Gate` answers first, then call `Rounds.Cancel(reason, then)`. `then` runs before anyone can start another fight: on a flag reset in a running game, `PayPassive` and `Clear` there. Pay passive points regularly through `WithLedger`.
- For BE2: save `History()`, and through `WithLedger` the scores, `Flags()` and `Cooldowns(now)`. Open rounds are not saved, and neither is `lastResult`.
- For BE11: `RoundAt` answers `poi_busy`. Wipe is `Rounds.Wipe()`, then `Hub.Reset` and `Hub.RevokePlayers`; "reset map" is `Cancel(model.CancelMapReset, ...)`.
- For BE12: `Open` and `POI` give a display its rounds, questions and flags. `Rounds` sends no feed events, so BE12 needs to add a hook for them in `round*.go`.
- Nobody owns building the player and tablet snapshots (`PlayerViews`, `TabletViews`) yet.
- For dejooo23 (I4): a restart forgets open rounds, so the first snapshot after it has no round and `lastResult` is null.

## 2026-12-05 (BE9, QR codes and tablets)

- BE9 is done on branch `feat/be9-qr-tokens`, which goes into `main` through a pull request. The code is `backend/internal/qr/`; `wired_test.go` shows it plugged into BE1, BE3 and BE6.
- It is not in `cmd/server` yet. To wire it: `codes := qr.NewCodes(qr.Key(config.QRSecret), config.PublicURL, venue, settings)` is both `game.RoundDeps.Codes` and `player.Parts.Codes`. `tablets := qr.NewTablets(savedPOIs, venue, rounds)` is `api.Deps.Tablets`, and `qr.NewViews(codes, rounds, clock)` is `TabletViews`, where `clock.Game()` is BE8's. Run `go codes.Rotate(ctx, hub.RefreshTablets)`.
- For BE8: call `hub.RefreshTablets` after the game state changes. Rotation would send it anyway, but only at the next period.
- For BE11: the pairing code endpoint is `Tablets.NewPairingCode`, `AdminPOI.tabletPaired` is `Tablets.Paired`, `boothUrl` is `Codes.BoothURL`, and deleting a POI needs `Tablets.Unpair` and `Hub.RevokeTablet`. Wipe leaves pairings alone.
- For BE2: save `Tablets.TokenHash(poi)` as each `POIRecord.TabletTokenHash`. The signing secret is not saved.
- For dejooo23 (E1): `QR_SECRET` is now in `deploy/.env.example`, the compose file and `docs/DEPLOY.md`. Anyone with an existing `deploy/.env` has to add it.

## 2026-12-05 (BE8, game clock)

- BE8 is done on branch `feat/be8-game-clock`, which goes into `main` through a pull request. `game.Clock` in `backend/internal/game/clock*.go` runs the game: start, pause, resume, end, times of peace, the cutoff, the flag reset and passive points.
- For whoever wires the server: build `game.NewClock(deps, hub, savedState)` instead of `NewRounds`, and take the rounds from `Clock.Rounds()`. The clock is their `Gate`, so only `Codes`, `Venue`, `Names` (BE3's registry), `Settings` and the questions are left. This replaces BE6's note on `Gate` and `NewLedger`.
- For BE11: use `Start`, `Pause`, `Resume`, `ResetMap` and `Wipe` of the clock, not those of the rounds; errors are `invalid_state`. Call `SettingsChanged` after every change of the settings, or the schedule does not apply. A wipe is also `player.Registry.Wipe` and then `Hub.RevokePlayers`.
- For BE2: save `Clock.Record()`, with the scores, flags, cooldowns and fight history from the rounds, and pass the `State` back to `NewClock`.
- For BE9 and the tablet snapshot: `Clock.Refusal(time.Now())` says whether anyone may scan, so whether to show a code. Tablets are refreshed when that changes.
- For BE12: `Clock.Game()` is the game of the display snapshot. The clock sends no feed events.
- For BE10: leaderboard time does not count during a pause (decided in `docs/FINDINGS.md`, BE10).
- For Mihailo Mitrovic (DA3, I2): "reset map" restarts the flag reset clock, and Resume during a time of peace skips it.

## 2026-12-05 (BE10, leaderboard and prizes)

- BE10 is done: `backend/internal/game/leaderboard.go`, tested with fakes. It is not wired into `cmd/server` yet.
- To wire it: `board := game.NewLeaderboard(game.LeaderboardDeps{Roster: registry, Game: clock, Fights: clock.Rounds()}, saved.PlaceTimes)`. `*player.Registry`, `*game.Clock` and `*game.Rounds` fit its interfaces as they are.
- Call `board.Observe(model.ToUnixMs(time.Now()), scores)` from a timer goroutine every few seconds, and after every change of scores or of the game state (capture, death, leave, pause, resume, end). `scores` comes from `rounds.WithLedger(func(l *game.Ledger) { scores = l.Scores() })`. Do not call it from inside a `ClockPublisher` method, which must not call back into the clock. Time counts only from one call to the next, and only if the game was running at the first call, so a call when a pause starts keeps the last seconds before it.
- Leaderboard for `DisplaySnapshot.Leaderboard`: `board.Entries(scores, ledgerFlags, limit)`, with `l.Flags()` taken in the same `WithLedger`. A limit of 0 lists everyone.
- `GET /api/admin/prizes`: `board.Prizes(config.Prizes)`. `GET /api/admin/stats` and `DisplaySnapshot.Stats`: `board.Stats(poiIDs)`, where `poiIDs` are the ids of the venue's POIs.
- For BE2: save `board.Records()` as `State.PlaceTimes` and pass them back to `NewLeaderboard`. The order of the records carries who reached a place first, so keep it. Time during the downtime is not counted.
- Wipe: call `board.Wipe()` with `Clock.Wipe()` and `Registry.Wipe()`. "Reset map" and a flag reset leave the leaderboard alone, as points are kept.
- For Mihailo Mitrovic (DA3): `winnerIds` holds at most one player, and an empty list means nobody has held the place yet. A player shown first in the standings of a lower place may not be its winner, as they won a higher one.

## 2026-12-05 (BE11a, venue and settings)

- BE11a is done: `backend/internal/venue/`, tested with fakes and with the real `qr` and `quiz` parts. It is not wired into `cmd/server` yet.
- Build order, since the parts read each other: `settings, err := venue.NewSettings(&saved.Config)` (nil gives the defaults; an invalid saved config is an error, so fall back or stop), `v, err := venue.New(saved.POIs, library)` (`*quiz.Library`; a fresh state gets the default booth), then `qr.NewCodes(key, publicURL, v, settings)`, `qr.NewTablets(v.Records(), v, rounds)`, `game.NewRounds(...)` with `Venue: v` and `Settings: settings`, and finally `v.Attach(venue.Links{Busy: venue.BusyFromRounds(rounds), Tablets: tablets, Booth: codes})`. Without `Attach`, no POI is ever busy and the admin list has no tablet flags or booth link.
- Saving (BE2): `settings.SetChanged(func(cfg model.Config){...})` and `v.SetChanged(func(records []model.POIRecord){...})` fire first on every change; `State.POIs` is `v.Records()`, which includes the tablet token hashes from `qr.Tablets`. Pairing a tablet is not a venue change, so save after `Pair` and `Unpair` too.
- Following changes: `settings.Subscribe` (for example to restart the QR refresh, or republish the config) and `v.Subscribe(func(){...})` (call `hub.RefreshTablets()` and `RefreshDisplays()`).
- BE11: `PUT /api/admin/config` is `settings.Set(cfg)` then `settings.Config()`; `GET /api/admin/pois` is `v.List()`; `PUT /api/admin/pois/{id}` is `v.Put(id, req)`; `DELETE` is `v.Delete(id)` (`not_found` or `poi_busy`). After `PUT /api/admin/pools/{bossId}` call `v.SyncBosses()`. The errors are `model.APIError`s already, with the codes of `docs/API.md`.
- `v.POIs()` lists the POIs for the display snapshot, in the order they were made; the rounds still have to fill in holder, round status and capture points (`game.Rounds.POI`).

## 2026-12-05 (BE2, persistence)

- BE2 is done: `backend/internal/store/`, tested, pushed to `main`, not wired into `cmd/server` yet. `go.mod` now needs `modernc.org/sqlite` (pure Go, no CGO, so the Docker image still builds without a C compiler).
- To wire it, at startup: `st, err := store.Open(cfg.DBPath)` (`DB_PATH`, `/data/boothbait.db` in the container; the file and its folder are created), `state, err := st.Load(ctx)` (an empty database gives the zero `State`: build the default settings with `model.DefaultConfig()` and the POIs and pools yourself), then give the pieces back: `player.NewRegistry(state.Players)`, `game.NewLedger(state.Players, state.Flags, state.Cooldowns)`, `qr.NewTablets(state.POIs, ...)`, `game.NewClock(deps, hub, state)`, `game.NewLeaderboard(deps, state.PlaceTimes)`.
- To save: `saver := store.NewSaver(st, snapshot, time.Second, logger)` and `defer saver.Close(ctx)` (before `st.Close()`), where `snapshot() model.State` collects `Game: clock.Record()`, `Config`, `Players: registry.Records()` **with each `Score` taken from the ledger** (the registry keeps it 0), `POIs` with `TabletTokenHash` from `Tablets.TokenHash(poi)`, `Flags` and `Cooldowns` from the ledger, `Fights: rounds.History()`, `PlaceTimes: board.Records()`, `Feed`, `Pools`. Take it under the same lock the services use, so it is one moment (`WithLedger`).
- What must call `saver.Changed()`: registration, email and consent, a rename or removal of a player, every settlement of a fight (score, flag, cooldown, history), a passive payout, the clock (start, pause, resume, end, reset, the flag reset), `board.Observe` when places change, every admin change (settings, POIs, bosses, pools, tablet pairing), the feed. A call is nearly free, so when unsure, call it. Call `saver.Flush(ctx)` right after a registration (a lost player is signed out) and before `Store.Backup`.
- Order at shutdown: stop the HTTP server, stop the services, `saver.Close(ctx)`, `st.Close()`. A crash loses at most one delay (1 s) of changes.
- `deploy/backup.sh` keeps using `sqlite3 .backup`, which works with the WAL file. `Store.Backup(ctx, path)` does the same from Go (`VACUUM INTO`), for an admin "download backup" if one is wanted.
- Decisions on rounds at a restart and on passive points during downtime are in `docs/FINDINGS.md` (BE2): both follow what St1viG decided, and the contract is unchanged. For St1viG: the one open idea is a `restart` value of `CancelReason` plus a saved `lastResult`, so a player whose fight vanished is told why; it is not needed, and the player app copes without it.
- The tests could not run with `-race` on the machine that built this; please run `go test -race ./internal/store/` where CGO works.

## 2026-12-05 (BE11, admin API)

- BE11 is done: `backend/internal/api/admin*.go`, tested with fakes and, once, with the real settings, venue, pool library and tablets. It is not wired into `cmd/server` yet, and `server.go` and `services.go` are unchanged: `Deps.Admin` is the `AdminDeps` of `admin.go`.
- What goes into `api.AdminDeps` (all fields are optional; a route whose part is nil answers `internal`, "not available yet", and the compile-time checks are in `admin_assert_test.go`): `Settings` the `*venue.Settings`; `Venue` the `*venue.Venue`; `Clock` the `*game.Clock`; `Tablets` the `*qr.Tablets`; `Pools` the `*quiz.Library`; `Board` the `*game.Leaderboard`; `Players` the `*player.Registry`; `Changed` the `saver.Changed` of `store.Saver`. `Config.AdminPassword` (`ADMIN_PASSWORD`) is read from the server's config, not from `AdminDeps`.
- Routes need: config `Settings`; game actions `Clock`; wipe `Clock`, `Players` and `Board`; POIs `Venue`; pairing `Tablets`; pools `Pools`; stats `Board` and `Venue`; prizes `Board` and `Settings`. `Clock` is optional for `PUT config` (the clock is told if it is there), and `Venue` for a pool change (the boss names are read again if it is there).
- The API calls `Clock.SettingsChanged()` after a successful `PUT /api/admin/config`, so do not subscribe it to the settings as well. It also calls `hub.RevokePlayers()` after a wipe and `hub.RevokeTablet(poi)` after a POI is deleted (the server's own hub).
- `AdminDeps.Changed` is called after every successful change of the config, a game action, a wipe, a POI, a deleted POI and a pool. The saver's snapshot has to take `Pools: library.Pools()`, and `POIs: v.Records()`, or those changes are lost at a restart.
- Startup: build the library from the saved pools when the database has any, and from `quiz.LoadPools` (the files) only for a fresh database. If the files win every time, a replaced pool is undone by a restart. The API does not write `backend/data/questions/`.
- A restart logs the admin out (tokens are in memory, 12 hours); the panel shows its login again on `unauthorized`.
- Open for the lead: wiring the real `Hub` events for `Venue.Subscribe` and `Settings.Subscribe` (`RefreshTablets`, `RefreshDisplays`) is still not done by the API; the admin routes only change the state.

## 2026-12-05 (BE12, display API)

- BE12 is done: `backend/internal/game/feed.go`, `backend/internal/api/display.go` and `display_featured.go`, tested, pushed to `main`, not wired into `cmd/server` yet.
- To wire it, in this order: `feed := game.NewFeed(game.FeedDeps{Venue: venue, Names: registry, Status: state.Game.Status}, state.Feed)`, then `clock := game.NewClock(roundDeps, feed.Wrap(hub), state)` (the feed wraps the hub, so the clock and its rounds publish through it), then `api.Deps{Hub: hub, Display: api.DisplayDeps{Game: clock, Rounds: clock.Rounds(), Venue: venue, Board: board, Feed: feed}}`. `board` is the `*game.Leaderboard`, `venue` the `*venue.Venue`, `registry` the `*player.Registry`. `Game`, `Rounds`, `Venue` and `Board` are required; without one, `GET /api/display` and the display's WebSocket snapshot answer "not available yet".
- Registration: call `feed.PlayerRegistered(username)` after a player registers; the game does not announce it. For saving: `Feed: feed.Records()` in the state, `feed.SetChanged(saver.Changed)`, and `Clear` is done by the feed itself on a wipe.
- The feed is only wired if it wraps the same hub the API uses; `Clock` and `Rounds` must be built with the wrapped publisher, not the hub. The clock needs `Reset` and `RefreshTablets`, which the wrapper passes on.
- Not covered by BE12, to wire: `board.Observe(now, scores)` on a timer and when scores change, so places are timed, and `hub.RefreshDisplays()` after it if the leaderboard changed (the rounds and the clock already refresh the displays after a fight, a capture or paid points). A display is also refreshed by the clock's `announce`.
- The frontend display fits the contract with no changes: it applies `round.updated`, `question`, `answer.result`, `flag.captured`, `feed.event` and `game.updated` to the snapshot, and a `feed.event` it has seen (same id) is dropped. It reads `featuredRoundId` first, which the server now sets, and falls back to the same rule.
- The admin Game tab reads `GET /api/display` for the game state; it works once the display is wired.

## 2026-12-05 (BE-WIRE, the server is wired)

- `backend/cmd/server` serves everything now: `go run ./cmd/server` from `backend/` with `ADMIN_PASSWORD` and `QR_SECRET` (16+ characters) set. The game is saved in `data/boothbait.db` (`DB_PATH`) and the pools come from `data/questions` (`QUESTIONS_DIR`); Docker sets both and needs no change. A new game has the booth only and is not started: log in to the admin panel, start it, and add POIs.
- Proven by `cmd/server/wired_test.go` (HTTP, WebSocket and a restart on the same file) and by a run of the built server with the Vite proxy in front of it (page, `/health`, `/api/display` and the WebSocket of the display and of a player through `localhost:5173`). Not done: a browser, a phone, a clean SIGTERM on Windows, and `go test -race` (no 64-bit C compiler here).
- For I1 (dejooo23, everyone): the first real game on phones can start now. The admin password is `ADMIN_PASSWORD`; `PUBLIC_URL` must be what the phones open or the QR codes point nowhere.
- For whoever balances (I5): `rounds.joinWindowMs` has a floor of 1 s, so a test that wants fast fights sets it to 1000 and `combat.bossHealth` low through `PUT /api/admin/config`.
- Open: the admin and the display screens have not been clicked through against this server; the notes in `docs/NOTES.md` ("I2: admin and clock test plan") are the plan. Every fight result, flag capture and passive payout is saved within a second; a crash loses at most that.

## 2026-12-05 (I6 load test, paused)

- Done: `backend/cmd/loadtest/` (`go run ./cmd/loadtest -start` builds and starts its own server, runs 150 phones, 10 POIs with tablets, displays, waves of 5 full rounds, phones and displays that never read, bursts of correct logins and pairings, and prints a Markdown report) and its library `backend/cmd/loadtest/load/`. `backend/cmd/server/load_test.go` runs a small crowd through the wired server (about 16 s, skipped with `-short`) and checks goroutines come back; `LOAD_PLAYERS`, `LOAD_SPOTS`, `LOAD_WAVES`, `LOAD_FLOOD` make it bigger. Numbers of one run are in `docs/LOAD.md`.
- Rate-limit finding, fixed: `internal/api/ratelimit.go` counted an attempt before trying it, so 20 correct tablet pairings sent at once from one address had 10 refused with `too_many_requests`. Now attempts run one at a time and only failures count (tests in `ratelimit_test.go`). Phones are never limited: only admin login and pairing use the limiter, and only failures count, so many phones behind one Wi-Fi address are fine. Ten wrong pairing codes or passwords per minute from the venue address still lock out pairing and login for the venue for a minute, by design.
- Left: run longer and bigger (the in-process run with `LOAD_PLAYERS=150 LOAD_WAVES=25` was stopped before it finished), measure the cost of a save with a long fight history (the state is saved whole; 24 players and 76 fights took 2 ms), goroutine count of the real process (the server exposes none), a run over a real network and phones, then finish `docs/LOAD.md` (what to do before the event), tick I6 in `ROADMAP.md` only if the targets are met, write `AIR_LOG` and `FINDINGS`.


## 2026-12-05 (I1-E2E, browsers against the real server)

- `cd frontend && npm run e2e:real` builds the Go server once, then each test file starts its own server (free port, temp database) and its own Vite with `BACKEND_URL` pointing at it, and drives headless Chromium without `?mock=1`. See `frontend/e2e-real/README`-style notes in `docs/FINDINGS.md` (I1-E2E). About 1 minute. Not yet in CI.
- Proven in a browser: admin login and settings and POI form and start, tablet pairing and its rotating QR (compared with the server's link), booth registration, a won fight with flag capture, email and profile, a lost fight, display (leaderboard, feed, live fight), pause during a fight and resume, group fight, restart on the same DB, offline banner, dropped network. No mismatch between frontend and backend was found.
- Seen once, not understood: in the group-fight test (two players on one tablet link, 6 s join window) Ada's phone showed "Connection lost" and stayed on "Starting... 0:00" for 20 s, so question 1 never came; it passed in the two runs before. It may be a WebSocket that dropped through the Vite proxy and was slow to reconnect, or a real missed `round.updated`/`question`; look at it first with `npx playwright test --config e2e-real/playwright.config.ts journey` and the trace.
- BUG-START (the agent that looked into the line above) was stopped by the user before it found the cause. It reproduced the symptom with the group-fight test of `frontend/e2e-real/journey.e2e.ts` and had only added throw-away tracing, which was not kept. Next step: run that test repeatedly, record the WebSocket frames of Ada's phone and the server log, and check whether a round start message is lost between the snapshot and the socket joining the hub, or whether the socket only drops through the Vite proxy.
- Left, in this order: (1) the last scan test (stranger at a spot, made-up code, old code, holder, taken name) is written in `journey.e2e.ts` but its final run was not seen; run `npm run e2e:real` and fix or drop it before trusting it. (2) A CI job for `e2e:real` (needs Go set up as well as Node and Chromium). (3) Not covered: the other admin tabs (stats, prizes, schedule, pools), wipe and reset map, a time of peace and a game end, a second POI with its own tablet at once, and everything that needs a real phone or HTTPS (camera scan, vibration, wake lock, Wi-Fi roaming).
- For St1viG, small and not blocking: the feed says "X captured the CLion flag" (the boss, not the spot), so two CLion spots read the same; a lost network is noticed only after the 25 s ping silence, so the banner can take that long to appear; the expired-code screen says "while you were typing", wording written for registration; a player who skipped the email prompt is asked again after a reload.

## 2026-12-05 (FE8, game feel of the player app)

- Done: bursts placed on the boss and on the player (`features/battle/feel.ts`), sound (`lib/sound.ts`, `hooks/useSound.ts`, `lib/SoundToggle.tsx`), vibration (`lib/haptics.ts`), the ticks. Nothing here has a test: the user asked for tests later. Good first tests: `answerFeel` and `targetPoint` (pure), `useTickSound` with fake timers, `setMuted` with a fake `AudioContext`.
- Left, needs a phone: listen to the sounds and tune volume and pitch (`MASTER_VOLUME` and `VOICES` in `lib/sound.ts`); look at where the bursts land on the sprites (`ARENA_PADDING` and the sizes in `feel.ts` follow the arena's CSS, so change them together); check that the first tap unlocks sound on iOS Safari; check the vibration on an Android phone (iOS Safari has none).
- The sound button is hidden where the browser has no `AudioContext`.

## 2026-12-05 (POLISH-1, four small fixes)

- Done and on `main`: the feed names the spot of a capture, the expired-code text per situation, "Later" on the email prompt kept per player (`bb.emailSkipped`), and the offline banner at once with a new connection on `online`. Reasons in `docs/FINDINGS.md` (POLISH-1).
- Not seen in a browser. To try: in a fight on a phone, switch on airplane mode (the banner should appear at once) and off (the fight should resume without a wait); press "Later" on the email prompt, reload, and open the profile (it asks again); scan an old tablet code.
- Left: no tests for any of this (the user said they come later). Good first ones: `describeScanError`, `skipEmail` saved and cleared on sign-out in `persist`, `networkLost` and `networkBack` in `gameStore.restart.test.ts`. The mock servers (`api/mock/server.ts`, `features/display/mockDisplay.ts`) still write the old feed text "X captured the CLion flag"; change them if they should look the same.

## 2026-12-05 (TEST-MODE)

- To try the fights alone: `cd frontend && npm run dev`, then open `http://localhost:5173/?test=1`. No backend needed. "Leave test mode" or `?test=0` goes back. `window.bbMock.correctChoice()` in the console tells the right answer.
- It is in `frontend/src/features/test/`; the mock options behind it (`player`, `unlimited`, `questions`) are described in `src/api/mock/README.md`.
- It does not exist in a production build. Playing against the real Go server without limits would need a server switch; nobody has that task.

## 2026-12-05 (SCANNER, in-app scanner)

- Done on branch `feat/qr-scanner`: `frontend/src/features/scanner/` and the "Scan a rune stone" button (`src/lib/ScanButton.tsx`). Reasons in `docs/FINDINGS.md` (SCANNER).
- Not tried on a real phone. To try over HTTPS (tunnel or deployment, see `docs/DEPLOY.md`), on an iPhone and an Android phone: allow and refuse the camera, scan a tablet's code from the venue distance, switch to another app and back, press the back arrow.
- A phone's camera app opens a scanned link in the default browser, so a player who registered in another browser is a stranger there. The in-app scanner stays in the same browser.
- The browser tests run slowly on a busy machine: after a restart (load over 150), 9 of 45 failed with the default workers; with `--workers=1`, 44 passed and the one click timeout passed on a rerun; later all 45 passed with `--workers=2`.

## 2026-12-05 (UI-FIGHT, the fight screen)

- The fight screen follows the design mockup (see `docs/FINDINGS.md`, UI-FIGHT). To see it: `cd frontend && npm run dev`, open `http://localhost:5173/?test=1` and pick the WebStorm spot.
- Checked in headless Chromium at 375x600, 375x667, 390x844, 540x960 and 1280x800. Not seen on a real phone or in Safari: the boss is sized with container query units (iOS 16 or newer).
- Art still missing: attack, hurt and death of the Storm Wizard (they borrow idle frames), and real art and character names of the other four bosses (`BOSS_TITLES` in `src/lib/bosses.ts`). The mockup also links a victory screen that was not in the export.
- The restart test of `npm run e2e:real` fails on `main` without this task too: it still expects the email prompt after a reload, which POLISH-1 changed. The title menu pull request (#26) rewrites that step; this task only changed the health check of the offline test. With the stale step replaced by opening `/profile`, all 12 tests passed here.

## 2026-12-05 (TITLE-MENU)

- Done on branch `feat/title-menu`: the title menu is the home screen of the player app, with a placeholder map behind START (`frontend/src/features/menu/`). Next for the map: replace `MapScreen.tsx`.
- The QR scanner (#25) landed first and is merged into this branch: its button moved from the deleted welcome page to the map behind START, and `/scanner` is one of the menu's routes. START could open the scanner directly instead; nobody has decided that.
- It shares Silkscreen with UI-FIGHT (the boss fight screen, #27), which landed first and is merged into this branch.
- Two sessions running `npm run e2e` at once share port 5198, and the second one silently tests the first one's code (`reuseExistingServer`). Run yours on another port when someone else is testing.
- A step of `e2e-real/restart.e2e.ts` still expected the email prompt after a reload, which POLISH-1 removed; it is fixed here.
- Not tried on a real phone: safe areas on a notched screen, the GIF on mobile data, the browser bars changing the height.

## 2026-12-06 (printed spot codes)

- `STATIC_QR=1` fixes the spot codes and `go run ./cmd/spotcodes <ids>` prints their links (`docs/DEPLOY.md`). Branch `feat/static-qr`.
- Not done: no code has been printed or scanned from paper, `docs/API.md` does not name `STATIC_QR`, and a demo address and a lasting `QR_SECRET` are still to be settled.

## 2026-12-06 (DA5, IntelliJ IDEA art)

- Branch `feat/intellij-sprites` packs the twin dragons: idle, hurt, the orange fire attack and the purple laser (`special`). The phone fight screen now plays attacks.
- Still missing: IntelliJ IDEA's death (borrows idle frames) and a character name (`BOSS_TITLES`), the Storm Wizard's attack, hurt and death, and all art of CLion, PyCharm and RustRover.
- The venue display (`features/display/BossSprite.tsx`) shows idle, hurt and death only.
- Not tried on a real phone; checked in headless Chromium at 390x800.

## 2026-12-06 (MAP-HERE, the phone map)

- Done on branch `feat/player-map`: a hint per POI, tap-to-place in the admin panel, and the phone map behind START with the last scanned spot. `MAP-ARROW` (a compass arrow on that map) comes next, on `feat/map-arrow`.
- The database moves to schema version 2 at the next start (a `hint` column); an older server then refuses it.
- To do for the event: sketch the venue, make `venue.png` (see `frontend/public/assets/maps/README.md`), commit it, then place the spots and write their hints in the admin panel.
- Nobody has tried the map on a real phone.
- C0 files changed (`docs/API.md`, `backend/internal/model/`, `frontend/src/types/`): `POI`, `AdminPOI`, `POIRequest` and `POIRecord` have `hint`.

## 2026-12-06 (DA5, CLion art)

- Branch `feat/clion-sprites` packs the lion: idle, stomp (`attack`), scream (`special`), and `hurt`, `hurtleft`, `hurtright`. Art and notes only.
- Next, once UI-FIGHT-2 has merged: pick one of the animations starting with `hurt` at random on each hit, in `features/battle/` (and `features/display/BossSprite.tsx` if wanted). Frame 0 of each lion hit is a baked white flash, so the screen's own hit flash should be skipped for CLion.
- Still missing: death of both CLion and IntelliJ IDEA, and character names.

## 2026-12-06 (flag captured page)

- Branch `feat/flag-captured`: a capture now shows its own page (`features/result/FlagCaptured.tsx`) with "Leaderboard" and "To the hub" (the map). Every other result keeps the old panel.
- Browser tests that leave a result use `continueButton`, which matches "Continue" and "To the hub"; after the latter the title menu is one "Main menu" tap away.
- `npm run e2e:real` is flaky: runs fail in different tests, also on `main` without this change. The last scan test of `journey.e2e.ts` failed in the one run that reached it, and its cause is not known.
- Not tried on a real phone.

## 2026-12-06 (UI-FIGHT-2, the updated fight mockup)

- Branch `feat/fight-layout-v2` follows the second export of the fight design; `bossTitle` calls IntelliJ IDEA the Twin Dragons.
- No browser test was added: `frontend/e2e/` is held by MAP-ARROW. The timer's new place is covered by a unit test.
- Still missing: the victory screen the mockup links to is not in the export, PyCharm and RustRover have no art, and the layout was not tried on a real phone or Safari.

## 2026-12-06 (DA5, random hit reactions)

- Branch `feat/random-hurt`: a hit plays any of the boss's `hurt...` animations, on the phone and the venue display, and CLion gets no extra flash from the phone screen.
- IntelliJ IDEA's hit art also has a flash baked in but is not in `OWN_HIT_FLASH`; nobody has decided that.

## 2026-12-06 (MAP-ARROW, the compass arrow)

- Done on branch `feat/map-arrow`; MAP-HERE is merged (#30).
- Not tried on a real phone. Over HTTPS, on an iPhone and an Android phone: open `/map?calibrate`, allow the compass, check that the reading follows the phone (about 0 facing north, 90 facing east), then that the arrow points at a POI; refuse the permission once.
- To do at the venue: `venue.png` and `venue.json` (see `frontend/public/assets/maps/README.md`).
- Not built: counting steps to move a character on the map. It was discussed and put off; a small test page on real phones should come before it.
- This branch also fixes a map browser test of #30 that depended on timing.

## 2026-12-06 (DEFEAT-PAGE)

- Branch `feat/defeat-page`: a death now shows its own page (`features/result/Defeated.tsx`).
- Not done: no `death` art for any drawn boss is used here (the page shows the winner), and the page was not tried on a real phone or Safari.

## 2026-12-06 (UI-FIGHT-3, a bigger boss)

- Branch `feat/bigger-boss`: the boss on the phone fight screen is about as large as in the design. The venue display was not changed.
- Checked in headless Chromium in test mode from 320 x 568 to 540 x 960. Not tried on a real phone or Safari.
- `feat/random-hurt` (#36) edits the same two files in other places.

## 2026-12-06 (DOOR-OPENING, the title menu's doors)

- Done on branch `feat/door-opening`: START opens the doors and walks through them to the map (`frontend/src/features/menu/doorEntry.ts`).
- Not tried on a real phone or in Safari: the zoom's smoothness, the animated WebP, a possible seam around the door at odd screen sizes.
- The design export also holds a "Hub" screen (map with flags, the chosen spot, a short leaderboard and a bottom bar). Nobody has that task.
- `npm run e2e:real` was not run: only the title menu and the arrival on the map changed.

## 2026-12-06 (HUB)

- Done on branch `feat/hub`: the Hub (`frontend/src/features/hub/`) behind the title menu's doors.
- The demo's own map is in (`frontend/public/assets/maps/hub.webp`, rooms in `features/hub/hubMap.ts`). Realms: CLion dark mountains (north west), WebStorm storm (north east), PyCharm green with the snake (south west), IntelliJ IDEA lava (south east), and the lake hut for the booth's spot (RustRover's old room). The venue picture `venue.png` is still not made.
- RustRover has a room on the mockup's map; give that room to another boss or drop it with the new map.
- Not tried on a real phone or in Safari.

## 2026-12-06 (DA5, wizard, cobra, dragon death; RustRover shelved)

- Branch `feat/wizard-art-shelve-rustrover`.
- Art still missing: death of CLion and PyCharm, players, flags.
- Next: the wizard's screen effects and the cobra's overlays in `features/battle/`, after #37. The exports are in St1viG's downloads, not in the repo.
- Rename the mock spot "Rust corner" once `frontend/e2e/` is free.
## 2026-12-06 (BARE-CODES)

- Branch `feat/bare-codes`: the scanner reads fixed codes printed without a web address (`docs/DEPLOY.md`, "Codes without a web address").
- The values to print for `booth` and `spot-1` to `spot-5` were made from the `QR_SECRET` in `backend/data/.env.demo` on St1viG's Mac. The server for the event must use that secret, `STATIC_QR=1` and those POI ids.
- No print has been scanned with a real phone yet.

## 2026-12-06 (REGISTER-QR)

- Branch `feat/bare-codes`, with BARE-CODES: registration moved to `<address>/register`. The booth stone is now only the CLion boss.
- Not tried on a real phone.

## 2026-12-06 (SAVER-PILEUP, the flaky load test)

- Branch `fix/saver-pileup`: `Saver.fire` no longer lets saves queue up (see `docs/FINDINGS.md`), with a regression test in `internal/store/saver_test.go`.
- To check the cause again: `GOMAXPROCS=2 go test -race -count=1 -run TestSmallCrowd -v ./cmd/server` in `backend/` (or `go test -race -c`, then run the binary with `-test.timeout 75s` for a dump of every goroutine).
- For I6 (dejooo23): the 1500 setting saves of `load_test.go` take 16 to 77 s on 2 cores; consider a smaller `cfg.Flood` there. Not changed here.
## 2026-12-06 (DA5, screen effects)

- Branch `feat/screen-effects`: wizard flash, shake and dimming, cobra fang and venom overlays, new wizard death, and the deaths of CLion and PyCharm. Every playable boss has all its art now.
- Not tried on a real phone. Look there at the white flash, and whether the venom hides the question for too long.

## 2026-12-06 (WOOD)

- Branch `feat/wood-redesign`, stacked on `feat/hub` (#43) with `feat/bare-codes` merged in: merge those first, then this pull request.
- Every screen of the player app has the wood look. New pages: `/dungeons` and `/camp` (`/leaderboard` and `/profile` are Camp tabs). A new player lands on the Hub after registering.
- The profile carries `stats` (`docs/API.md`, `GET /api/me`). The server's save is at schema version 3.
- Not tried on a real phone: look at the parchment masks and SVG filters on a mid-range phone (the fight browser tests got slow when several agents ran at once), the Flex card's share sheet, and the scanner's rune circle over the live camera.
- The tablet, the venue display and the admin panel keep their old look.
## 2026-12-06 (SPEECH-BUBBLES)

- Branch `feat/speech-bubbles`: bubbles from `speech-bubbles.zip`, lines for the four playable bosses, and a plain set for the rest (`frontend/src/lib/taunts.ts`).
- Edit the lines freely, but keep each under 80 characters: `lib/taunts.test.ts` checks it. RustRover has no voice of its own.
- Not tried on a real phone. Look at how long a bubble stays and whether it covers the boss's face too often.

## 2026-12-06 (pre-demo review, issue #41)

- `docs/PRE_DEMO_REVIEW.md` checks the issue's list against the repo and says what to do first and what to cut. Found: `feat/hub` and `feat/screen-effects` (CLion and PyCharm deaths) were on the remote, unmerged and unclaimed (merged since, #42 and #43); BARE-CODES and email registration are on no remote branch.
- Next: push the local work, run the Docker stack behind a tunnel on two phones, then venue setup and the `DEMO.md` rewrite.

## 2026-12-06 (DA4b, question pools of 200)

- The four playable pools (`clion`, `pycharm`, `intellij-idea`, `webstorm`) have 200 questions each: 120 easy, 60 medium, 20 hard, 160 language and 40 `ide`. Short on purpose: prompt up to 80 characters, choices up to 25, code up to 4 lines of 30 (easy up to 2). Written by one agent per boss, snippets run and compared with the answers; the Kotlin ones in IntelliJ IDEA were checked by hand.
- Still open: a person should play rounds of each pool to find ambiguous questions.
- A fight asks `questionsPerDifficulty` (4 by default) questions per level and then stays on hard, so a fight uses about 4 easy and 4 medium questions and then only hard ones; most of the 120 easy ones are rarely seen, and the 20 hard ones repeat after 20 answers. Raise `questionsPerDifficulty` in the admin settings, or change the ramp, if rounds should use more of the easy and medium questions.

## 2026-12-06 (JB-LOGOS, logos on the wood and paper)

- `<Logo kind material size tilt />` from `components/logo/` is the one way to put a JetBrains tile on a screen; `logoForBoss(bossId)` gives the kind of a boss. Use `material="stamp"` on parchment and `"engraved"` on wood.
- Next: the Flex card and a PWA manifest were discussed, not built. Real JetBrains artwork would replace `logoPath` if the team wants the gradients.

## 2026-12-06 (boss icons)

- Each boss has `icon.png` and `icon-dark.png` (128 x 128) under `frontend/public/assets/sprites/bosses/<id>/`, built by `npm run build` in `art/`; see `art/README.md`. No screen uses them yet.
- Next: swap `BossPortrait` (Hub, Dungeons), `BossHead` (Trophy shelf) and the Hub marker to `bossIconUrl` where a head fits better than the cut sprite; those files belong to the wood redesign's screens, so check `docs/IN_PROGRESS.md` first.
