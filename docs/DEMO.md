# Demo

> **Out of date (written at `fb2fb00`, before the backend).** The backend, display, admin, title menu and Go tests in CI now exist, and RustRover is shelved. Read `docs/PRE_DEMO_REVIEW.md` before using the script, the numbers or the Known gaps table.

Material for the hackathon demo (roadmap task E3): a 5 minute script, a slide outline, the numbers, likely questions and what is not finished.

Every number here was measured on a clean checkout of `main` at commit `fb2fb00` (2026-12-05, 20:00), unless a row says otherwise. Anything not measured is not in this file. Re-measure before presenting if `main` has moved: the commands are in [How the numbers were measured](#how-the-numbers-were-measured).

## What is real and what is not

Say this at the start, not in the Q&A. The demo runs the **real player app** against a **mock server in the browser**. There is no working game backend yet; see [Known gaps](#known-gaps).

## 1. The 5 minute script

Roughly 2:30 for the game, 2:30 for how it was built. Rehearse once: the join window is 15 seconds of waiting.

### Before you go on stage

1. `cd frontend && npm install && npm run dev`. No backend is needed.
2. Open `http://localhost:5173/?mock=1` in a browser window narrowed to a phone (390 x 800, the size the browser check used), or use `npm run dev -- --host` and open it on a real phone. Nothing was tried on a real phone yet.
3. `?mock=1` is remembered in local storage. To start again with no account, open the console and run `bbMock.wipe()`, or clear site data.
4. Open the console once, so `bbMock` is ready. Keep the repo open on `docs/IN_PROGRESS.md` for part B.

The mock's codes and console switches are in `frontend/src/api/mock/README.md`.

### Part A: the game (about 2:30)

| Time | Scene | What you do | What the audience sees |
|---|---|---|---|
| 0:00 | **The pitch** | Say it in one sentence: players walk around the venue, scan a QR code at a point of interest and fight that spot's JetBrains boss in a timed quiz; winning captures the flag | The welcome screen at `/?mock=1` ("Welcome to BoothBait") |
| 0:20 | **Register at the booth** | Open `http://localhost:5173/scan?code=booth&mock=1`. `booth` is the code on the booth's QR. Type a username, submit | The username form. A taken or bad name gives an error tied to the field. The first fight starts right after: that is the rule, new players learn the game at our booth |
| 0:45 | **Join window** | Wait. The round forms for 15 seconds; bots join about half the time and race you | A countdown and the players in the round, with a leave button |
| 1:00 | **The fight** | Answer the questions. To play perfectly, run `bbMock.correctChoice()` in the console: it returns the index of the right answer of the open question. Get a chain of correct answers | Question with code, answer buttons, an 8 second timer, boss health (130) and player health (100), stacks. With the default settings 3 stacks make a 15 damage hit and 6 make a 20 damage hit. Particles and placeholder sprites |
| 1:40 | **Result and email** | Kill the boss | "Flag captured!" (or "Boss beaten, but not fast enough" if a rival held the flag with a faster time), then the email and consent form after the first fight, then the profile with score, rank, held flags and cooldowns |
| 2:00 | **Refusals** | Open `/scan?code=x-cooldown&mock=1`, then `x-running`, `x-holder`, `x-paused`. Optionally run `bbMock.wipe()` and scan `pycharm-hall` to show "Register at our booth first" | Each message says why and for how long. These `x-` codes always give one refusal. Other refusals: `x-full`, `x-closing`, `x-unavailable`, `x-notstarted`, `x-ended`, `x-fighting` |
| 2:15 | **Optional: the tablet** | Open `http://localhost:5173/tablet?mock=1` on a second window. Its fake data is separate from the player mock, so do not try to scan it with the player app. Check how it looks before the demo: the author of this file did not open it in a browser | The POI tablet page: a rotating QR code and the round states (forming, in progress, paused, closed), per `docs/AIR_LOG.md` |
| 2:20 | **Rough edges** | Start a fight at `pycharm-hall` (a real code, so it needs the account again if you wiped) and run `bbMock.dropConnection(5000)` | A connection-lost banner and a fresh snapshot when it returns. `bbMock.setPaused(true)` cancels a running fight, with no points lost. Say that questions never pause, even offline |

If a fight goes badly, that is the demo too: "The boss got you" costs points, and a score can go below zero. Leaving costs the same as dying.

Other codes: `rust-corner`, `web-cafe`, `idea-lab` are the other POIs; `expired` and anything unknown give `code_expired` and `invalid_code`. After a fight you are on a 15 minute cooldown at that POI, so use another code for a second fight.

### Part B: how it was built with JetBrains Air (about 2:30)

Open `docs/IN_PROGRESS.md` and `docs/AIR_LOG.md` on the screen. Five points, 30 seconds each.

1. **Parallel agents, each in its own git worktree.** Three people each own a track (backend, player app, display/admin/content) and start several Air agents at once. Tasks C1, DA6, DA5, C0, FE1, BE5, BE4 and BE7 each ran in their own worktree and branch or detached checkout, as `docs/AIR_LOG.md` records. The three player-app QA agents ran at the same time in three worktrees: their fixes landed between 19:38 and 19:46, eight minutes. Git history spans 4 h 34 min (15:26 to 20:00) and 162 commits; of the 127 without merges, 115 are from 18:00 on.
2. **The claims table is how agents stay out of each other's way.** `docs/IN_PROGRESS.md` lists every task with its owner and the exact files it holds. The rule is in `CLAUDE.md`: check it before editing, claim your files first, tick each point in the same commit as the work. There are 13 `docs: claim ...` commits. Show a row and say that a new agent session reads it before touching anything. When the QA agents needed the player app files back, the FE-QA row says they were "taken back while the agents work".
3. **Contract first.** C0 produced `docs/API.md` (290 lines), the Go model in `backend/internal/model/` and TypeScript types **generated from the Go types** (`frontend/src/types/api.gen.ts`, 718 lines). A test fails when the generated file or the doc is out of date. Once it landed (merged 18:46), the player app got an API client, a mock server and a store within 20 minutes (19:05), without a backend. The mock implements the same interface as the real client, so switching to the real server later changes no screen.
4. **Review and QA agents found real bugs.** The best examples, all with tests that came with the fix:

   | Commit | Found | By |
   |---|---|---|
   | `d0c2be4` | An old snapshot could overwrite newer fight data (an ended round or an answered question came back), and a rescan wiped the open question | Logic review agent |
   | `3491cbd` | A tap that landed as the next question arrived answered the next question; a dead token stayed after a wipe | Logic review agent |
   | `a7dbad2` | Two timer bugs in the WebSocket client: a socket that never opens was never replaced, and a replaced connection's timer dropped its successor | Logic review agent |
   | `cc5f72f` | The profile flashed for a moment between the fight and its result | Logic review agent |
   | `ace630c`, `5ffa8db`, `417eaac` | The mock deviated from the contract in seven places (for example `retryAt`, shared ranks, username length in code points). Conformance tests against the generated types and `docs/API.md` now fail on drift | Contract conformance agent |
   | `e85c774` | A scanned code was ignored while an old fight result was still on screen | Browser agent (headless Edge, 4 screen sizes) |
   | `1e16f17` | Pixelify Sans drew "fight" as "Aght" (font ligatures); JetBrains Mono would have merged `!=` in quiz code | UI kit agent, in a headless browser |
   | `intellij-idea-073` (question) | A quiz question whose answer depended on a JDK optimisation that the language spec allows but does not require; replaced. The five question-pool agents also ran the snippets they could (Python, Node, `tsc --strict`, clang, JDK 25) and checked Rust and Kotlin by hand | DA4 lead agent, reading every question |
   | `38021a0` | The IntelliJ IDEA sprite used another boss id (`intellij`) than the contract (`intellij-idea`); a test now compares sprite names with the contract's list | Found by the BE4 agent while working on something else |

   The DA5 and C0 plans also went through a planning sub-agent first; the DA5 one found that the open C1 pull request already added CI, so the sprite task did not duplicate it.
5. **Humans decided, agents built.** Every `docs/AIR_LOG.md` entry has a "Review" line with what the team chose or rejected: for example the cutoff before a time of peace, the shared admin password, "leaving costs the same as dying", skipping sound. Say plainly that several entries still say "not reviewed yet". Notes for the next session go into `docs/HANDOFF.md` and the reasons into `docs/FINDINGS.md`, so a cold agent can pick up where the last one stopped.

Close with one sentence: the contract and the mock let three people build three layers at the same time, and the claims table kept their agents from colliding.

## 2. Slide outline (10 slides)

Times add up to 5 minutes if slides 3 and 4 are shown as a live demo instead.

**1. BoothBait**
- A venue-wide capture-the-flag quiz, built with JetBrains Air.
- Notes: One sentence on the idea. Name the three team members and their tracks. 15 seconds.

**2. The game in one loop**
- Register at our booth, walk to a POI, scan its rotating QR code, fight the JetBrains boss (CLion, RustRover, PyCharm, IntelliJ IDEA, WebStorm), capture the flag.
- Notes: Flags earn passive points that decay to a floor and reset every 2 hours (points are kept), so late arrivals get a fresh map. Bosses are the products people came to see. 25 seconds.

**3. Live demo: the phone**
- Register, fight, capture, refusals (script part A).
- Notes: Say before you start that this runs on a mock server in the browser. Use the scan codes from the script. 2 minutes.

**4. Rules that keep it fair**
- Answers checked on the server. Winner must also be faster than the current holder. 15 minute cooldown per POI. Rounds have no time limit, but questions and damage escalate, so a POI is not blocked for long. A QR code that refreshes every few seconds so it cannot be shared remotely.
- Notes: Each rule has a reason in `docs/FINDINGS.md`. Point at one: leaving costs the same as dying, otherwise players would leave at low health and the death penalty would mean nothing. Say which of these exist only as rules and contract so far (see slide 10). 30 seconds.

**5. Three owners, many agents, one repo**
- Tracks: backend, player app, display/admin/content. Each owner runs several agents, each in its own worktree. Everything goes to `main`, small commits, pull before every push.
- Notes: 162 commits from 3 authors in 4.5 hours. Commits are under the owner's git name whether typed or written by their agent, so we cannot split human and agent commits by author. 25 seconds.

**6. Contract first**
- `docs/API.md` -> Go model -> generated TypeScript types -> mock server -> every screen.
- Notes: The decision that made parallel work possible. Types are generated, a test fails when they drift, and the mock is tested against the same contract. 25 seconds.

**7. The claims table**
- `docs/IN_PROGRESS.md`: task, owner, state, files held, points ticked in the same commit as the work.
- Notes: Show a real row. The coordination mechanism is a Markdown table in the repo, which agents read before they edit. It also works when a human joins. 25 seconds.

**8. Agents that check agents**
- Three QA agents in parallel: a browser agent, a logic reviewer, a contract tester. Fixes for races, a screen flash and a scan that was ignored, seven mock deviations found, with regression tests.
- Notes: Use the table from script part B. Be honest that the same class of bug is still in the repo (the boss id in the mock, see Known gaps): QA agents are not a guarantee. 30 seconds.

**9. By the numbers**
- 162 commits, 3 authors. 415 frontend tests passing, 63 art tests passing. About 5,800 lines of frontend app code and about 4,900 lines of frontend tests.
- Notes: Only quote rows from the measured table in section 3. Say that Go tests were counted but not run on the machine that measured. 20 seconds.

**10. Where we are and what is next**
- Done: contract, player app against the mock, POI tablet page with fake data, combat math, quiz engine, flags and scoring ledger, five question pools, UI kit, placeholder sprites.
- Not done: the Go game server (HTTP, WebSocket, rounds), the venue display and admin screens on `main`, real art, a run on real phones.
- Notes: Read the Known gaps table out. Next: merge the server and the screens, then I1 (a full round on real phones). Invite questions. 30 seconds.

## 3. Facts measured from the repo

Measured at `fb2fb00` on a clean checkout (`git worktree` of `origin/main`), 2026-12-05.

### Commits

| Fact | Number |
|---|---|
| Commits on `main` | 162 (127 without merges, 35 merge commits) |
| By git author, all commits | St1viG 68, Mihailo Mitrovic 59, dejooo23 35 |
| By git author, without merges | Mihailo Mitrovic 51, St1viG 41, dejooo23 35 |
| By type, without merges | docs 53, feat 44, fix 13, test 9, style 2, ci 2, chore 2, refactor 1, build 1 |
| Merge commits | 10 pull requests, 15 "merge main into ..." and 10 other merges |
| `docs: claim ...` commits | 13 |
| Rows in the claims table (`docs/IN_PROGRESS.md`) | 24 |
| Commits by hour of 2026-12-05 (without merges) | 15h: 6, 16h: 2, 17h: 4, 18h: 28, 19h: 86, 20h: 1 |
| First and last commit | 15:26 and 20:00 (4 h 34 min) |
| AI attribution (`Co-Authored-By`, "Generated with") in any commit message | 0 |

Authors are git names. An agent commits under the git identity of the person who started it, so these are people plus their agents, not agents alone.

### Agents, from `docs/AIR_LOG.md`

The log has 17 entries before the one for this task. An entry counts one agent, plus the sub-agents it names.

| Entry | Agents | Worktree |
|---|---|---|
| Rules review (1st) | 1 (Opus 5.5) | no |
| Rules review (2nd) | 1 (Opus 5.5) | no |
| Claims tracking (`IN_PROGRESS.md`) | 1 (Sonnet 5.5) | no |
| C1 dev setup | 1 (Sonnet 5.5) | yes |
| Roadmap split between owners | 1 (Opus 5.5) | no |
| DA6 particles, UI kit, fonts | 1 (Sonnet 5.5) | yes |
| DA5 sprites | 1 + 1 planning sub-agent | yes |
| C0 API contract | 1 + 1 planning sub-agent | yes |
| FE1 client, mock, store | 1 (Sonnet 5.5) | yes |
| FE2 to FE7 screens, then QA | 1 + 3 QA sub-agents, each in its own worktree | the QA ones |
| BE5 combat math | 1 (Sonnet 5.5) | yes |
| BE4 quiz engine | 1 (Sonnet 5.5) | yes |
| DA4 question pools | 1 lead + 5 sub-agents, one per boss (Opus 5.5) | no (a branch) |
| BE7 flags and scoring | 1 (Sonnet 5.5) | yes |
| DA1 POI tablet page | 1 (Opus 5.5) | no (a branch) |
| E1 hosting and backups | 1 (Sonnet 5.5) | no |
| I4 restart and reconnect, player app side | 1 (model not recorded: its heading was lost in a merge) | no |
| **Total** | **27 agents in 17 entries** (5 Opus 5.5 entries, 11 Sonnet 5.5 entries, 1 not recorded) | 8 entries name a worktree, plus the 3 QA agents |

The log is not complete: DA2 and DA3 (Mihailo Mitrovic's track) and the tasks started after the last entry have no entry yet, so 27 is a floor.

### Tests

| Suite | Result | How |
|---|---|---|
| Frontend (`npm test`, Vitest) | **415 tests in 37 files, all passing** | Run |
| Art (`cd art && npm test`) | **63 tests, all passing** | Run |
| Frontend `npx tsc -b`, `npm run lint`, `npm run build` | All exit 0 | Run |
| Go (`backend/`) | **96 test functions and 1 fuzz target, not run** | Counted with `grep` for `func Test` and `func Fuzz`. There is no Go toolchain on the machine that measured, so no pass or fail is claimed. Table-driven subtests make the executed count higher |

Frontend tests by area:

| Area | Tests |
|---|---|
| `src/api` (client, socket, contract, mock) | 114 |
| `src/store` | 91 |
| `src/components` (UI kit, particles) | 63 |
| `tests/` (asset, build and contract-schema checks run by Node) | 40 |
| `src/pages` | 24 |
| `src/features/tablet` | 26 |
| `vite.config.test.ts` | 11 |
| `src/features/result` / `profile` / `battle` / `scan` / `register` | 11 / 8 / 10 / 7 / 4 |
| `src/lib` | 6 |

Go test functions by package: `internal/model` 28, `internal/quiz` 32, `internal/game` 23, `internal/boss` 8 and 1 fuzz target, `cmd/server` 5. `docs/HANDOFF.md` records that the Go check of the question pools passed while merging DA4; that was not re-run here.

### Lines of code

Counted with `wc -l` over files tracked by git.

| Area | Code | Tests |
|---|---|---|
| Go (all) | 2,244 | 2,730 |
| Go `internal/model` (types, config, question format) | 1,339 | 1,055 |
| Go `internal/quiz` (quiz engine) | 422 | 741 |
| Go `internal/game` (flags, passive points, scoring, cooldowns) | 308 | 544 |
| Go `internal/boss` (combat math) | 98 | 259 |
| Go `cmd/server` (serves `/health`) | 77 | 131 |
| Frontend TypeScript and TSX (without generated types) | 5,846 | 4,862 (includes the `tests/` helpers) |
| Frontend `src/api` (client, socket, mock) | 1,886 | 1,698 |
| Frontend `src/store` | 1,013 | 1,211 |
| Frontend `src/components` (UI kit, particles) | 696 | 534 |
| Frontend player screens (`src/features/{register,scan,battle,result,profile}`) | 1,157 | 371 |
| Frontend `src/pages` | 290 | 190 |
| Frontend POI tablet (`src/features/tablet`) | 655 | 302 |
| Frontend generated types (`api.gen.ts`) | 718 | |
| Frontend CSS | 910 | |
| Art packer (`art/*.mjs`) | 769 | 402 |
| Documentation (`docs/`, `ROADMAP.md`, `CLAUDE.md`) | 1,711 | |

The venue display, map, leaderboard and admin folders under `frontend/src/features/` are still empty on `main`: 0 lines.

### How the numbers were measured

```
git worktree add --detach <dir> origin/main        # a clean checkout, no uncommitted work
git rev-list --count HEAD ; git shortlog -sn HEAD ; git shortlog -sn --no-merges HEAD
cd frontend && npm ci && npx vitest run --reporter=json --outputFile=vt.json
cd frontend && npx tsc -b && npm run lint && npm run build
cd art && npm ci && npm test
grep -c '^func Test' <each backend *_test.go>       # Go was not run
git ls-files <paths> | xargs cat | wc -l            # lines of code (Python and data files not counted)
```

## 4. Questions the judges may ask

**Is there a tablet or a display?**
There is a tablet page (`/tablet`, rotating QR code and round states) that runs on its own fake data. The venue display and the admin panel are not on `main`.

**Does the game work end to end?**
The player app does, against a mock server that runs in the browser and plays whole fights with bots. The Go game server is not built yet: `main` serves only `/health`, plus packages for the shared types, combat math, the quiz engine and the flags and scoring ledger, none of them wired to an HTTP endpoint. Nothing has run on a real phone.

**Why build against a mock?**
So three people could build three layers at once. The contract (`docs/API.md`) was written first, the types are generated from the Go model, and the mock is tested against both, so it cannot quietly drift from what the real server must do. The mock and the real client share one interface; switching changes no screen.

**What did JetBrains Air do, and what did you do?**
Air ran the agents: several at once, each in its own worktree. The coordination was ours: the claims table, the contract, small commits to `main`. The agents wrote most of the code and docs; the people chose the rules and settled each open question (the "Review" lines in `docs/AIR_LOG.md`). The log is written by the agents in the repo, not exported from Air.

**How do you know the agents' code is right?**
Tests, mostly: 415 frontend and 63 art tests pass (we ran them), and contract tests check every response and message against the generated types and `docs/API.md`. Three QA agents (browser, logic review, contract) found and fixed real bugs, listed above. But the review is thin in places: several `docs/AIR_LOG.md` entries say "not reviewed yet", the C0 contract has not had its review by all three, and the Go tests were not run on the machine that produced these numbers.

**Which bugs did the agents miss?**
One we know of: the mock and `frontend/src/lib/bosses.ts` still call the IntelliJ IDEA boss `intellij`, while the contract and the sprite folder use `intellij-idea`. With the real server the app would show the id "Intellij-idea" instead of the product name, and in the mock the sprite path points at a folder that no longer exists (not tried in a browser). It was found while writing this file.

**How do you stop people cheating?**
By design: answers are checked on the server; the QR code on each tablet refreshes every few seconds (10 s by default) and the server accepts only the current and previous one, so a screenshot is useless remotely; the winner must beat the holder's server-measured time; one fight at a time per player; tokens are random and only their hash is stored. The contract and the quiz engine package encode this, but the tablet, the QR token code and the HTTP server that would enforce it are not built yet.

**Who wrote the code, the agents or you?**
Both. Agents commit under the git name of whoever started them, so the commit counts per author (St1viG 68, Mihailo Mitrovic 59, dejooo23 35) mix people and agents. `docs/AIR_LOG.md` is the record of agent work. The log lists 27 agents in 17 entries and is incomplete.

**Is the balance right?**
No. Health, damage, crits, escalation and points are placeholders (task I5). With them, an unbroken chain kills a 130 health boss in at most 9 answers. Real tuning needs the real backend and real players.

**Are the quiz questions good?**
Four playable pools of 200 questions each (120 easy, 60 medium, 20 hard, about 80% on the language and 20% on IDE features, kept short for a few seconds of reading), grown from the first five pools of 90 by one agent per boss; RustRover's 90 are shelved. They ran the code snippets they could and the lead agent read every question and replaced one. Rust and Kotlin snippets were checked by hand, and a teammate has not yet played a few rounds of each pool to find ambiguous questions (`docs/AIR_LOG.md`, `docs/HANDOFF.md`). The mock does not use these pools.

**What about the art?**
Sprites are placeholders drawn in code by a packer in `art/`, with frame data; real art is to come and can drop into `art/frames/` without code changes. The UI is a small placeholder kit (Pixelify Sans, JetBrains Mono, both under the SIL Open Font License). No sound.

**What happens if the server restarts, or a phone loses connection?**
Phone side: the WebSocket reconnects by itself with a growing delay, replaces a connection that was silent for 25 s, and the app shows a banner. Questions never pause during a drop, by rule. Server side: state is meant to go to SQLite; what happens to a running fight on a restart is still an open question (`ROADMAP.md`). Neither is tried against a real server.

**Does it scale to a whole venue?**
Not known. Load testing (I6) has not started. The rule that a round has at most 5 players, with one fight per POI at a time, keeps each POI small.

**What about player emails?**
The contract requires consent and an email format check, and the app asks for both after the first fight. In the demo the email goes to the mock and is stored nowhere. Real storage, and what the team does with the emails, are not built or decided.

**Why a 2 hour flag reset, a 15 minute cooldown, fights with no time limit?**
Each rule has its reason in `docs/FINDINGS.md`. Short version: the reset limits how long one very fast run can lock a flag; the cooldown is per POI so players keep moving; escalating questions and damage end a round without a timer, so a POI is not blocked for long.

**What is next?**
Merge the backend (HTTP/WebSocket server, rounds, persistence, QR tokens) and the tablet, display and admin screens; then I1, a full round on real phones; then balance and hosting with HTTPS (phone cameras need it).

## 5. Known gaps

Plain list of what is not built or not checked, at `fb2fb00`.

| Gap | State |
|---|---|
| **Real game backend** | Not on `main`. The server serves `/health` only. Merged packages: shared types and config (`internal/model`), combat math (`internal/boss`), quiz engine (`internal/quiz`), flags and scoring ledger (`internal/game`). None is wired to an HTTP endpoint or a WebSocket; `internal/api`, `player` and `store` are empty, and the round lifecycle (BE6) and game clock (BE8) are not started. A remote branch for the HTTP API (`feat/be1-api`) exists but is not merged and was not reviewed for this file. Nothing is saved to SQLite; on the mock the player app keeps accounts in the browser's local storage |
| **Venue display, admin panel, leaderboard, map** | Not on `main`: their folders under `frontend/src/features/` are empty. Branches `feat/da2-display` and `feat/da3-admin` exist on the remote but are unmerged and were not reviewed here |
| **POI tablet** | On `main` at `/tablet` (pairing, rotating QR code, round states, 26 tests), but only with its own fake data (`/tablet?mock=1`). It is not connected to the player mock, and I did not open it in a browser, so in the demo the scan is still a typed URL. It needs `POST /api/tablet/pair` and the tablet WebSocket role from a server that does not exist yet |
| **Question pools** | Four pools of 200 questions are on `main` and pass the Go check (per `docs/HANDOFF.md`, not re-run here). Nobody has played rounds of them yet, and the mock does not use them: it has its own small set in `frontend/src/api/mock/content.ts` |
| **Art** | Placeholder sprites generated in code (22 files in `frontend/public/assets/sprites/`). The "real art packed" points of DA5 are unchecked. The art style is not made. No sound |
| **Real phones, real network** | Not tried. The player app was played through in headless Edge at 390x800, 360x640, 320x568 and in landscape, against the mock. The fourth answer needs a scroll on a 320x568 phone |
| **Full round end to end (I1)**, restart and reconnect against a server (I4), admin and clock (I2), display (I3), balance (I5), load (I6) | Not started: they need the real backend. A mock-side part of I4 is claimed by dejooo23 in `docs/IN_PROGRESS.md`, not finished |
| **Hosting with HTTPS, backups, venue setup (E1, E2)** | E1 is claimed, not done; E2 not started |
| **Contract review** | C0 is written and used, but its review by all three team members is still unchecked in `docs/IN_PROGRESS.md` |
| **Go tests** | Exist (96 test functions and 1 fuzz target at this commit) but were not run by the author of this file: no Go toolchain on that machine. CI (`.github/workflows/ci.yml`) is meant to run them; its status was not checked |
| **Boss id `intellij` vs `intellij-idea`** | A real mismatch in `frontend/src/api/mock/content.ts` and `frontend/src/lib/bosses.ts`; see the Q&A. Not fixed here, since this task changes no code |
| **Game values** | Placeholders (I5). Open rules questions are listed at the end of `ROADMAP.md` and in "Not decided yet" in `docs/API.md` (ties in fight time, what happens to a running fight at a restart, and more) |
| **Agent log** | Incomplete: no entries for DA2, DA3 or for tasks started after E1. Several entries say "not reviewed yet" |
