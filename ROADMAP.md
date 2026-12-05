# Roadmap

Planned work, split so the three team members, and several Air agents for each of them, can work at the same time. Rules are in `docs/FEATURES.md` and `docs/features/`.

## Where things stand (2026-12-05, with BE8)

- **Done:** C1; BE1 to BE12 and BE11a (BE12 is not wired into the server yet); FE1 to FE7; DA1 to DA4 and DA6; I2-DA, I3-DA; E3.
- **In progress:** C0 (waits for review) and DA5 (St1viG).
- **Unclaimed:** no backend task. The two jobs listed under the BE tasks are not tasks yet.
- **Not connected yet:** the screens are built against mocks. The server has the API router and the WebSocket hub, but no game service is plugged into it, so I1 waits for the unowned work listed under the BE tasks and an HTTPS address for the phones.

## How to work in parallel

- **Contract first.** Phase 0 fixes the API, the shared types and the data formats. After that, every track builds against the contract and none waits for another.
- **One owner per folder.** Each task lists the folders it touches. Two tasks that run at the same time never touch the same folder, so agents can commit to `main` without conflicts.
- **Contract changes go through C0.** If a task needs a change to `docs/API.md`, `frontend/src/types/` or `backend/internal/model/`, it asks the owner of C0 instead of editing them itself.
- **Mock, don't wait.** The frontend works against a mock server (FE1) until the real backend is ready. The backend tests its logic with unit tests, without the frontend.
- **Work on `main` only.** Pull with rebase before every push, and keep each commit to one task (`feat(backend): ...`, `feat(frontend): ...`).
- **Mark progress here.** Put `(in progress, name)` after a task when someone starts it, and check it when it is done. Track its files and finished points in `docs/IN_PROGRESS.md`. Log agent work in `docs/AIR_LOG.md`.

## Tracks

| Track | Owner | Covers |
|---|---|---|
| **BE** Backend | St1viG | Go server: game rules, rounds, scoring, persistence, API; also C0 and C1 |
| **FE** Player app | dejooo23 | What players see on their phones: scan, register, fight, results |
| **DA** Display, admin and content | Mihailo Mitrovic | POI tablets, venue display, admin panel, questions (DA1 to DA4) |

St1viG started the art tasks DA5 and DA6 before the tracks were assigned and keeps them, so the DA track owner leaves `art/` and `public/assets/` alone. Who owns what, and why, is in `docs/IN_PROGRESS.md`.

Each owner runs one agent per task that is ready, usually two or three at once.

In the task tables, `internal/` paths are under `backend/`, and `src/` and `public/` paths are under `frontend/`.

## Phase 0: contract (blocking, short)

Do this first, in one sitting. Everything else depends on it.

- [ ] **C0. API contract and shared types** (owner: BE, reviewed by all three) (in progress, St1viG)
  - Written and merged (#4); only the review is missing. It should also answer the contract questions in `docs/HANDOFF.md` ("FE-QA") and "Not decided yet" in `docs/API.md`.
  - Write `docs/API.md`: REST endpoints (register, scan, join, leave, answer, email, admin, display) and WebSocket messages (round forming, round start, question, answer result, health and stacks, round end, flag captured, feed event, game paused or reset).
  - Mirror the types in `backend/internal/model/` and `frontend/src/types/`.
  - Define the question file format in `backend/data/questions/README.md`, with one sample file.
  - Define all admin settings with defaults (join window, cooldown, reset interval, QR refresh, health, damage, crits, escalation, points, passive rate and floor, death penalty) in `backend/internal/model/config.go`.
  - Decide: WebSocket for live updates; storage (proposal: SQLite through `modernc.org/sqlite`, no CGO); how a player token is issued and sent.
  - Touches: `docs/API.md`, `backend/internal/model/`, `frontend/src/types/`, `backend/data/questions/README.md`.
- [x] **C1. Dev setup** (owner: BE, can run alongside C0)
  - Replace the sample `main.go` with an HTTP server that serves `/health`.
  - Vite proxy from the frontend to the backend; one command per side, as in `CLAUDE.md`.
  - Touches: `backend/cmd/server/`, `frontend/vite.config.ts`.

## Phase 1: build (all tracks in parallel)

Tasks in one track can run at the same time unless "needs" says otherwise. A task that needs another can start against a stub of it.

### BE: backend

| ID | Task | Needs | Touches |
|---|---|---|---|
| BE1 | HTTP router, WebSocket hub, player token middleware, config loading (done) | C0, C1 | `internal/api/` |
| BE2 | Persistence: save and load all game state, survive a restart (done) | C0 | `internal/store/` |
| BE3 | Players: register with a username at the booth, email with consent, lookup by token (done) | C0 | `internal/player/` |
| BE4 | Quiz engine: load pools, same seeded question order for everyone in a round, each player at their own pace, difficulty rising with question number, per-question timeout, server-side answer check (done) | C0 | `internal/quiz/` |
| BE5 | Combat math: boss and player health, damage growing with round time, stacks, crits, wrong and missed answer damage (done) | C0 | `internal/boss/` |
| BE6 | Round lifecycle: 15 s join window, max 5 players, solo or group, refused scans (running, full, cooldown, holder, paused, closing soon, already fighting, not registered), cancelling fights, questions that never pause, death, leaving, first kill ends the round, fight time from round start (done) | BE4, BE5 (stubs are fine) | `internal/game/round*.go` |
| BE7 | Flags and scoring: capture only if faster than the holder, capture points, passive points with decay and floor, death and leave penalty, holder block, per-POI cooldown from the moment a player is out (done) | C0 | `internal/game/scoring*.go`, `internal/game/flags*.go` |
| BE8 | Game clock: 2 hour flag reset, pause and resume (clear flags and cooldowns, keep points), scheduled time of peace, no passive points while paused (done) | BE7 | `internal/game/clock*.go` |
| BE9 | QR tokens: rotating signed token per POI, accept the current and previous token, booth code that also registers; tablet pairing (done) | C0 | `internal/qr/` |
| BE10 | Leaderboard and prizes: ranking, time spent at each place, prize winners (done) | BE7 | `internal/game/leaderboard*.go` |
| BE11 | Admin API and auth: every setting from C0, start, pause, reset, bosses per POI, question pools, live stats (done) | BE1 | `internal/api/admin*.go` |
| BE12 | Display API: feed events, live fight stream, map state (done) | BE1 | `internal/api/display*.go` |

Every backend task is done or claimed. C0 still waits for its review, so tasks use the contract as written.

No task owns these yet. St1viG is leaving them to the rest of the team: claim one in `docs/IN_PROGRESS.md` before starting. Keeping the settings and the POIs, which was on this list, is done in BE11a (dejooo23).

- **The player snapshot (`api.PlayerViews`) and `player.Game`.** BE9 builds the tablet snapshot; nothing builds the player's.
  - The snapshot is `Clock.Game()` (BE8), `player.Service.Profile`, the player's running cooldowns (`Ledger.Cooldowns`, with POI names from the venue), and the round, question and last result of `Rounds.Player`.
  - `player.Game.Standing` gives every player's score and the player's flags from the ledger, and whether `Rounds.History()` has a fight of theirs.
  - Reach the ledger through `Rounds.WithLedger`, and call neither the rounds nor the clock inside it, which deadlocks. Collect there, and look up the rest afterwards.
- **Plugging the services into `backend/cmd/server`.** BE11a's entry in `docs/IN_PROGRESS.md` says its lead wires it, so ask dejooo23 first.
  - Load the question pools (`quiz.LoadPools`, `quiz.NewLibrary`; `deploy/` passes their folder as `QUESTIONS_DIR`) and the saved game (`store.Open`, `Load`). Then build the players, settings, venue, QR codes, tablets, leaderboard and clock (`game.NewClock`, taking the rounds from `Clock.Rounds()` instead of calling `NewRounds`), put them with the hub into `api.Deps`, and save through a `store.Saver`. The BE2, BE3, BE8, BE9, BE10 and BE11a notes in `docs/HANDOFF.md` give the calls, and the `wired_test.go` files in `backend/internal/qr/` and `backend/internal/venue/` show much of it.
  - It needs the player snapshot. A fresh game has a booth with a boss, but starting it and adding other POIs take the admin API (BE11, in progress).
- The player app's mock still calls IntelliJ IDEA `intellij` (`frontend/src/api/mock/content.ts`), but the contract and the sprite folder use `intellij-idea`.

### FE: player app

| ID | Task | Needs | Touches |
|---|---|---|---|
| FE1 | [x] API and WebSocket client, mock server with fake rounds, token and running fight kept in local storage for reconnects | C0 | `src/api/`, `src/store/` |
| FE2 | [x] App shell and routing, opening the app from a scanned QR link | C0 | `src/App.tsx`, `src/pages/` |
| FE3 | [x] Booth registration: username, then straight into the first fight | FE1 | `src/features/register/` |
| FE4 | [x] Scan results: join and countdown, "round in progress, wait", "go to our booth", cooldown countdown, "this flag is yours", "game paused" | FE1 | `src/features/scan/` |
| FE5 | [x] Battle screen: question, answer buttons, question timer, both health bars, stacks and crits, leave button with a warning that it costs points | FE1 | `src/features/battle/` |
| FE6 | [x] Round result: won and captured, won but slower than the holder, died, left, someone else won (0 points) | FE1 | `src/features/result/` |
| FE7 | [x] Email and consent after the first fight; player profile with score and held flags | FE1 | `src/features/profile/` |

FE3 to FE7 only need FE1's mock, so they run at the same time.

### DA: display, admin and content

| ID | Task | Needs | Touches |
|---|---|---|---|
| DA1 | POI tablet page: rotating QR, round forming with countdown and player count, round in progress (done) | C0 | `src/features/tablet/` |
| DA2 | Venue display: leaderboard, map with flag holders, message feed, live view of an active fight (done) | C0 | `src/features/display/`, `src/features/leaderboard/`, `src/features/map/` |
| DA3 | Admin panel: start, pause, reset, bosses per POI, all settings, time of peace schedule, prizes, live stats, question pools (done) | C0 | `src/features/admin/` |
| DA4 | Question pools, one agent per boss (CLion, RustRover, PyCharm, IntelliJ IDEA, WebStorm), each with easy to hard questions (done) | C0 question format | `backend/data/questions/<boss>.json` |
| DA5 | Boss, player and flag sprites with frame data (in progress, St1viG) | none | `art/`, `public/assets/sprites/` |
| DA6 | Particles, UI elements, fonts, optional sound (done) | none | `public/assets/`, `src/assets/`, `src/components/ui/`, `src/components/particles/` |

DA4 splits into one agent per boss, so five question pools can be written at once. DA5 and DA6 need nothing and can start before C0 is done.

The art style is not made yet; St1viG makes it later. DA6 shipped placeholders that can be restyled without code changes (see `frontend/src/assets/ui/README.md`), and skipped sound.

## Phase 2: integrate

Starts when a track's tasks are done, and switches the frontend from the mock to the real backend.

- [ ] **I1. Full round end to end** (all): booth registration, scan at a POI, solo and group fights, capture, cooldown, on real phones.
- [ ] **I2. Admin and clock end to end** (BE, DA): pause, resume, flag reset, time of peace, every setting taking effect. (I2-DA, the admin side, is done; the rest waits for BE11, BE12 and the clock plugged into the server)
- [ ] **I3. Display end to end** (DA): feed, leaderboard and live fight on a big screen during real fights. (I3-DA, the part without the backend, is done; the rest waits for BE1, BE6 and BE12)
- [ ] **I4. Restart and reconnect** (BE, FE): restart the server mid-game, drop a phone's connection mid-fight. (The player-app side is done against the mock, dejooo23; the real server and real phones are still to try.)
- [ ] **I5. Balance** (all): health, damage, escalation and points, so a round takes about a minute and a fast player can still beat a holder.
- [ ] **I6. Load** (BE): many phones and five full rounds at once.

### Extra tasks

Added along the way; files and points are in `docs/IN_PROGRESS.md`.

- [x] **FE-QA.** Browser smoke test, logic review and contract conformance of the player app. (dejooo23)
- [x] **FE-E2E.** Playwright tests of the player app, with a CI job. (dejooo23)
- [x] **I4-FE.** The player-app side of I4, against the mock. The rest of I4 needs BE2 and the rounds plugged into the server, then the phone test plan in `docs/FINDINGS.md`. (dejooo23)
- [x] **FE-PERF.** Performance and accessibility audit of the player app; the numbers are in `docs/FINDINGS.md`. (dejooo23)

## Phase 3: event and demo

- [ ] **E1. Hosting**: public HTTPS address (phone cameras need HTTPS), backups of the game state. Files are in `deploy/` and `docs/DEPLOY.md`; nothing is deployed yet, so this stays open. (dejooo23)
- [ ] **E2. Venue setup**: tablets paired to POIs, booth code printed, display cast.
- [x] **E3. Demo**: walkthrough of the game and of how Air agents built it, from `docs/AIR_LOG.md`. Script, slides, numbers and Q&A are in `docs/DEMO.md`; it was written before BE1 was merged, so re-measure the numbers and recheck the known gaps before presenting.

## Open questions that block tasks

| Question | Blocks |
|---|---|
| Final health, damage, crit and escalation values (C0 sets placeholders) | I5 |
| What happens to the points and flags of a player who never gives an email? | BE10 (the prizes ignore it; see `docs/FINDINGS.md`) |
| Does our booth have a capturable flag? | E2 |
| Which fight is streamed when several are active? BE12 proposes the running round with the most fighters still in, then the oldest (`docs/FINDINGS.md`, BE12) | review |
