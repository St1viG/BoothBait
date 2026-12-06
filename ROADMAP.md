# Roadmap

Planned work, split so the three team members, and several Air agents for each of them, can work at the same time. Rules are in `docs/FEATURES.md` and `docs/features/`.

## Where things stand (2026-12-06, before the demo)

- **Done:** C1; BE1 to BE12, BE11a and BE-WIRE (all served by `cmd/server`); FE1 to FE8 and the screens after the design mockups, the Hub (#43) and DA5's screen effects with the CLion and PyCharm deaths (#42); DA1 to DA4 and DA6; I2-DA, I3-DA; E3 (out of date). E1 has files only, nothing is deployed.
- **In progress:** C0 (waits for review), DA5 (art), I1-E2E (stopped), I6 (load), BUG-START (stopped, not fixed). Work not on `main` yet: BARE-CODES (PR #45) and email registration.
- **Not started:** E2 (venue picture, spots, printed codes), I5 (balance).
- **Not tried:** anything on a real phone, and the Docker stack. What is left before the demo, and what to cut, is in `docs/PRE_DEMO_REVIEW.md`.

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

Wiring the services into the server, with the player snapshot, is done (BE-WIRE), and so are the settings and the POIs (BE11a, dejooo23).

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
- [x] **TEST-MODE.** Play on the dev server without signing up, scanning or waiting: `?test=1`. (St1viG)
- [x] **STATIC-QR.** A server setting for spot codes that never change, so they can be printed for a demo; no print scanned yet. (St1viG)
- [x] **REGISTER-QR.** Registration from its own QR code with a name and an email, apart from the booth's boss; not yet tried on a phone. (St1viG)
- [x] **WOOD.** The player app in the wood and parchment look of the seven "wood" design mockups, with the Dungeons and Camp pages and player stats on the server; not yet tried on a real phone. (St1viG)
- [x] **JB-LOGOS.** JetBrains product logos as ink stamps on the paper and engravings on the wood of the player app. (St1viG)
- [ ] **BOOTH-SCREEN.** The booth's big screen at `/booth`, in the wood look: the code that opens the game, the map of the dungeons and the leaderboard; not yet tried on the TV (in progress, Mihailo Mitrovic)
- [x] **DEMO-COOLDOWNS.** A button on the booth screen that clears every player's cooldowns, for testing and the demo; no password, so guard or remove it before a real event. (Mihailo Mitrovic)
- [x] **BARE-CODES.** The in-app scanner reads fixed codes printed without a web address; no print scanned yet. (St1viG)
- [x] **STONE-CODES.** The four printed stones open Twin Dragons, Storm Wizard, CLion and PyCharm whatever the server's `QR_SECRET`; no stone scanned yet. (St1viG)
- [x] **SCANNER.** Scan a spot's QR code from inside the player app on a phone; not yet tried on a real one. (St1viG)
- [x] **UI-FIGHT.** The fight screen after the team's design mockup, with the Storm Wizard art for WebStorm. (St1viG)
- [x] **TITLE-MENU.** The title menu as the home screen of the phone app. The map behind START is a placeholder. (St1viG)
- [x] **MAP-HERE.** The map on the phone: where the player last scanned, every spot with a hint, and tap-to-place for the admin. The picture of the venue is not made yet. (St1viG)
- [x] **MAP-ARROW.** A compass arrow on that map, pointing from the last scanned spot to a chosen one; not yet tried on a phone. (St1viG)
- [x] **FLAG-PAGE.** The "Flag captured" page after the team's design mockup, shown after a capture; not yet tried on a real phone. (St1viG)
- [x] **DEFEAT-PAGE.** A page of its own for a player the boss killed; not yet tried on a real phone. (St1viG)
- [x] **SAVER-PILEUP.** Slow saves of the game no longer queue up behind each other, which failed the backend load test in CI now and then. (St1viG)
- [x] **UI-FIGHT-2.** The fight screen after the updated design mockup. (St1viG)
- [x] **UI-FIGHT-3.** A bigger boss on the fight screen, as large as in the design; not tried on a real phone. (St1viG)
- [x] **DOOR-OPENING.** START on the title menu opens the dungeon's doors and walks through them to the map; not yet tried on a real phone. (St1viG)
- [x] **HUB.** The Hub screen behind the title menu's doors, on live data. Its map is the demo's own; not yet tried on a real phone. (St1viG)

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
