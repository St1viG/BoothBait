# In progress

Which tasks from `ROADMAP.md` are being worked on, and which files they hold. Check here before editing: files listed under a task that is not done belong to that task's owner.

## Keeping this file current

- **Starting a task:** add it to the table with its owner, files and points, and mark it `(in progress, name)` in `ROADMAP.md`.
- **Finishing a point:** check it below right away, in the same commit as the work.
- **Changing files:** if a task needs files that are not listed, add them to its row first, and only if no other task holds them.
- **Finishing a task:** once every point is checked, set its state to `done` and check it in `ROADMAP.md`. Its files are then free.

## Track owners

Each person owns one track from `ROADMAP.md` and starts its tasks, with their own agents, as they become ready. Owning a track does not claim its files: a task claims files only when it starts, in the table below.

| Owner | Track | Tasks | Can start |
|---|---|---|---|
| St1viG | **BE** backend, plus the contract and the art already started | C0, C1, BE1 to BE12, DA5, DA6 | C0, C1, DA5, DA6 now; BE2 to BE5, BE7 and BE9 once C0 is done |
| dejooo23 | **FE** player app | FE1 to FE7 | FE1 and FE2 once C0 is done; FE3 to FE7 once FE1's mock is up |
| Mihailo Mitrovic | **DA** POI tablets, venue display, admin panel, question pools | DA1 to DA4 | All four once C0 is done (DA4 needs only the question format) |

Why this split:

- St1viG already holds C0 and C1, which belong to the backend track, so the backend stays with them.
- The phone app and the display/admin screens are both React, but in separate folders (`src/features/<name>/`), so dejooo23 and Mihailo Mitrovic never edit the same files.
- DA5 and DA6 stay with St1viG, who started them. Mihailo Mitrovic's DA tasks only read from `frontend/public/assets/`.
- Shared frontend files (`src/types/`, `src/App.tsx`, `src/pages/`, `src/api/`, `src/store/`) belong to C0, FE1 and FE2. The DA screens use the API client from FE1; changes to it go through dejooo23, changes to types through St1viG (C0).
- Phase 2 tasks are shared as the roadmap lists them: I1 by all, I2 by St1viG and Mihailo Mitrovic, I3 by Mihailo Mitrovic, I4 by St1viG and dejooo23, I5 by all, I6 by St1viG.

## Claimed files

| Task | Owner | State | Files and folders |
|---|---|---|---|
| C0. API contract and shared types | St1viG | in progress | `docs/API.md`, `backend/internal/model/`, `frontend/src/types/`, `backend/data/questions/README.md` and the sample question file |
| C1. Dev setup | St1viG | done | `backend/cmd/server/`, `frontend/vite.config.ts`, `frontend/vite.config.test.ts`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/tsconfig.node.json`, `.github/workflows/ci.yml` |
| DA5. Sprites | St1viG | in progress | `art/`, `frontend/public/assets/sprites/`; for the boss animations also `frontend/src/features/battle/` (`BattleScreen.tsx`, `battle.css`, `battle.test.tsx`, `sprites.ts`, `sprites.test.ts`, `ScreenEffects.tsx`, `effects.ts` and its test), `frontend/src/features/display/BossSprite.tsx` and `frontend/src/lib/bosses.ts` with its test |
| DA6. Particles, UI, fonts, sound | St1viG | done | `frontend/public/assets/` except `sprites/`, `frontend/src/assets/`, `frontend/src/components/ui/`, `frontend/src/components/particles/`, `frontend/src/components/preview/`, `frontend/kit.html`, `frontend/tests/`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.test.json`, and `frontend/package.json` with its lockfile (copied unchanged from C1's pull request) |
| FE1. API client, WebSocket client, mock server, store | dejooo23 | done | `frontend/src/api/`, `frontend/src/store/` |
| FE2. App shell and routing | dejooo23 | done | `frontend/src/App.tsx`, `frontend/src/main.tsx`, `frontend/src/index.css`, `frontend/index.html`, `frontend/src/pages/` |
| FE3. Booth registration | dejooo23 | done | `frontend/src/features/register/` |
| FE4. Scan results | dejooo23 | done | `frontend/src/features/scan/`, `frontend/src/lib/`, `frontend/src/hooks/` (shared helpers used by FE4 to FE7) |
| FE5. Battle screen | dejooo23 | done | `frontend/src/features/battle/`, `frontend/src/store/testing.tsx` |
| FE6. Round result | dejooo23 | done | `frontend/src/features/result/` |
| FE7. Email, consent and profile | dejooo23 | done | `frontend/src/features/profile/` |
| DA1. POI tablet page | Mihailo Mitrovic | done | `frontend/src/features/tablet/`, `frontend/src/main.tsx` (FE2 is done) for the `/tablet` route, and `frontend/package.json` with its lockfile for the `uqr` dependency |
| DA4. Question pools | Mihailo Mitrovic | done | `backend/data/questions/clion.json`, `rustrover.json`, `pycharm.json`, `intellij-idea.json`, `webstorm.json` |
| DA2. Venue display | Mihailo Mitrovic | done | `frontend/src/features/display/`, `frontend/src/features/leaderboard/`, `frontend/src/features/map/`, and `frontend/src/main.tsx` (held by DA1) for the `/display` route |
| DA3. Admin panel | Mihailo Mitrovic | done | `frontend/src/features/admin/`, and `frontend/src/main.tsx` (held by DA1 and DA2) for the `/admin` route |
| FE-QA. Checks of the player app: browser smoke test and mobile polish, logic review, contract conformance (three agents) | dejooo23 | done | `frontend/src/api/`, `frontend/src/store/`, `frontend/src/pages/`, `frontend/src/lib/`, `frontend/src/hooks/`, `frontend/src/features/{register,scan,battle,result,profile}/` (the FE1 to FE7 folders, taken back while the agents work) |
| BE1. Router, WebSocket hub, token auth, config | St1viG | done | `backend/internal/api/`, `backend/cmd/server/`, `backend/go.mod`, `backend/go.sum`, `.github/workflows/ci.yml`, `docs/DEPLOY.md` (its backend checklist) |
| BE5. Combat math | St1viG | done | `backend/internal/boss/` |
| E1. Hosting and backups (files only, no backend code) | dejooo23 | done | `deploy/`, `docs/DEPLOY.md` |
| FE-E2E. Browser end-to-end test of the player app (Playwright) | dejooo23 | done | `frontend/e2e/`, `frontend/package.json` with its lockfile, `frontend/tsconfig.json` (reference to `e2e/`), `frontend/.gitignore`, `.github/workflows/ci.yml`, `frontend/src/api/index.ts` and `frontend/src/api/mockOptions.test.ts` (mock options from the link) |
| E3. Demo material | dejooo23 | done | `docs/DEMO.md`, `docs/AIR_LOG.md` (formatting only, entries kept) |
| I4-FE. Restart and reconnect, player-app side with the mock | dejooo23 | done | `frontend/src/api/mock/` (`server.ts`, `README.md`, new tests), `frontend/src/store/`, `frontend/src/pages/` (only where a recovery fix is needed), `docs/FINDINGS.md`, `docs/HANDOFF.md`, `docs/AIR_LOG.md` (one entry appended) |
| FE-PERF. Performance and accessibility audit of the player app on a mid-range phone profile | dejooo23 | done | `frontend/src/App.tsx`, `frontend/index.html`, `frontend/src/index.css`, `frontend/src/api/index.ts`, `frontend/src/api/lazyBackend.ts` (new, with its test), the two tests that import the mock (`frontend/src/pages/App.test.tsx`, `frontend/src/features/register/RegisterScreen.test.tsx`), `frontend/src/pages/` (only `AppScreen.tsx`, `screens.ts`, `index.ts` and new files), `frontend/src/lib/`, `frontend/src/hooks/`, `frontend/src/features/{register,scan,battle,result,profile}/`, `docs/FINDINGS.md`, `docs/HANDOFF.md`, `docs/AIR_LOG.md` (one entry appended) |
| BE4. Quiz engine | St1viG | done | `backend/internal/quiz/` |
| BE7. Flags and scoring | St1viG | done | `backend/internal/game/flags*.go`, `backend/internal/game/scoring*.go` |
| I3-DA. Display on a big screen, before the backend | Mihailo Mitrovic | done | `frontend/src/features/display/`, `frontend/src/features/leaderboard/`, `frontend/src/features/map/`, `frontend/src/features/tablet/tablet.css` (readable digits) |
| I2-DA. Admin panel against the contract, before BE8 and BE11 | Mihailo Mitrovic | done | `frontend/src/features/admin/`, `frontend/e2e/admin.e2e.ts` and the admin line of `frontend/e2e/README.md` (FE-E2E is done) |
| BE6. Round lifecycle | St1viG | done | `backend/internal/game/round*.go` |
| BE3. Players | St1viG | done | `backend/internal/player/` |
| BE9. QR codes and tablet pairing | St1viG | done | `backend/internal/qr/`, `backend/internal/api/config.go`, `backend/internal/api/config_test.go`, `deploy/.env.example`, `deploy/docker-compose.yml`, `docs/DEPLOY.md` |
| BE10. Leaderboard and prizes | dejooo23 | done | `backend/internal/game/leaderboard*.go` |
| BE11a. Venue and settings state | dejooo23 | done | `backend/internal/venue/` |
| BE2. Persistence: save and load all game state | dejooo23 | done | `backend/internal/store/`, `backend/go.mod`, `backend/go.sum` (the SQLite dependency) |
| BE8. Game clock | St1viG | done | `backend/internal/game/clock*.go` |
| BE12. Display API | dejooo23 | done | `backend/internal/api/display*.go`, `backend/internal/game/feed*.go` |
| BE11. Admin API and auth | dejooo23 | done | `backend/internal/api/admin*.go` |
| BE-WIRE. Wire the services into the server | dejooo23 | done | `backend/cmd/server/`, `backend/internal/api/config.go`, `backend/internal/api/config_test.go`, `deploy/.env.example`, `deploy/docker-compose.yml` |
| I6. Load test of the server | dejooo23 | in progress | `backend/cmd/loadtest/`, `backend/cmd/server/load_test.go`, `docs/LOAD.md` (fixes only in the owning package, with a regression test) |
| SPEECH-BUBBLES. The boss speaks in the fight: bubbles, lines for each boss, when it speaks | St1viG | done | `frontend/src/features/battle/` (`BossBubble.tsx`, `bubble.ts`, `taunts.ts`, `BattleScreen.tsx`, `battle.css`), `frontend/src/lib/taunts.ts`, `frontend/src/lib/bosses.ts`, `frontend/public/assets/bubbles/`, `frontend/src/assets/bubbles/` |
| DRAGON-SPEAKERS. Each of the twin dragons speaks from its own side | St1viG | done | `frontend/src/lib/taunts.ts`, `frontend/src/features/battle/bubble.ts`, `frontend/src/features/battle/BossBubble.tsx`, their tests, `docs/FEATURES.md` |
| DA4b. Question pools of 200 per boss (120 easy, 60 medium, 20 hard), short enough for a few seconds | St1viG | done | `backend/data/questions/clion.json`, `pycharm.json`, `intellij-idea.json`, `webstorm.json` (four pull requests, one per boss), `backend/data/questions/README.md`, `docs/FEATURES.md`, `docs/DEMO.md` |
| SHELVE-ROVER. RustRover out of the playable game | St1viG | done | `backend/data/questions/shelved/`, `backend/internal/venue/wired_test.go`, `frontend/src/api/mock/`, `frontend/src/features/admin/mockAdmin*.ts`, `frontend/src/features/display/mockDisplay.ts` |
| I1-E2E. Browser end-to-end against the real backend (Playwright) | dejooo23 | stopped (part done, see `docs/HANDOFF.md`) | `frontend/e2e-real/`, `frontend/package.json` + lockfile (scripts only), `frontend/tsconfig.json` (one reference), `.github/workflows/ci.yml` (a new job only), `docs/` notes; bug fixes found by it may touch the FE*/DA* frontend code (said in the commit) and minimal backend fixes with a test |
| FE8. Game feel of the player app: particles and sound | dejooo23 | done | `frontend/src/features/battle/`, `frontend/src/features/result/`, `frontend/src/features/scan/` (only where a screen needs it), `frontend/src/lib/`, `frontend/src/hooks/`, `frontend/src/store/` (a sound setting only), `frontend/src/components/ui/icons.ts` and `frontend/src/assets/ui/icons/` (two icons: sound, mute), `docs/` |
| BUG-START. Round stuck at "Starting 0:00" in a group fight | dejooo23 | stopped (not fixed) | `backend/internal/game/round*.go`, `backend/internal/api/ws.go`, `backend/internal/api/hub.go`, `frontend/src/api/socket.ts`, `frontend/src/store/` only if the bug is there |
| POLISH-1. Four small player-facing fixes | dejooo23 | done | `backend/internal/game/feed*.go`, `frontend/src/features/scan/`, `frontend/src/features/profile/`, `frontend/src/store/persist.ts`, `frontend/src/store/state.ts`, `frontend/src/store/gameStore.ts` (the email prompt and the network events), `frontend/src/store/wake.ts`, `frontend/src/App.tsx`, `frontend/src/pages/ScanEntry.tsx` |
| TEST-MODE. Browser-only test mode: no sign-up, no limits, dev server only | St1viG | done | `frontend/src/features/test/`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/pages/AppScreen.tsx`, `frontend/src/api/mock/`, `frontend/src/api/lazyBackend.test.ts`, `frontend/src/features/result/`, `frontend/e2e/testmode.e2e.ts`, `frontend/e2e/README.md`, `docs/` notes |
| SCANNER. In-app QR scanner for phones | St1viG | done | `frontend/src/features/scanner/` (new), `frontend/src/features/scan/ScanScreen.tsx`, `frontend/src/features/profile/ProfileScreen.tsx`, `frontend/src/pages/`, `frontend/src/lib/screenChunks.ts`, `frontend/src/lib/ScanButton.tsx`, `frontend/e2e/scanner.e2e.ts` and `frontend/e2e/README.md`, `frontend/package.json` with its lockfile |
| UI-FIGHT. Boss fight screen after the design mockup: cave backdrop, Storm Wizard art, hearts and segmented boss health | St1viG | done | `frontend/src/features/battle/`, `frontend/src/lib/` (`bosses.ts`), `frontend/src/features/register/RegisterScreen.tsx` and `frontend/src/features/scan/JoinScreen.tsx` (the fight warm-up call), `frontend/public/assets/` (`backgrounds/`, `fonts/silkscreen/`, `sprites/`), `frontend/src/assets/ui/fonts.css`, `frontend/src/hooks/useMediaQuery.ts`, `frontend/tests/` (the two font checks), `frontend/e2e-real/restart.e2e.ts` (the health check of one test; I1-E2E is stopped), `art/`, `docs/` notes |
| TITLE-MENU. Title menu as the home screen of the phone app | St1viG | done | `frontend/src/features/menu/`, `frontend/src/pages/`, `frontend/src/App.tsx`, `frontend/src/features/profile/EmailScreen.tsx`, `frontend/src/store/gameStore.ts` and `testing.tsx` (a leaderboard request), `frontend/src/assets/ui/fonts.css`, `frontend/public/assets/backgrounds/`, `frontend/public/assets/fonts/`, `frontend/e2e/`, `frontend/e2e-real/`, `frontend/tests/`, `frontend/src/store/gameStore.restart.test.ts`, `docs/` notes and `ROADMAP.md` |
| STATIC-QR. Printable spot codes | St1viG | done | `backend/internal/qr/`, `backend/internal/api/config.go` and `config_test.go`, `backend/cmd/server/app.go`, `backend/cmd/spotcodes/` (new), `deploy/.env.example`, `deploy/docker-compose.yml`, `docs/DEPLOY.md` |
| BARE-CODES. Fixed codes printed without a web address | St1viG | done | `frontend/src/features/scanner/`, `frontend/e2e/scanner.e2e.ts`, `docs/` notes and `ROADMAP.md` |
| REGISTER-QR. Registration apart from the booth boss, with name and email | St1viG | done | `backend/internal/{model,player}/`, `backend/cmd/loadtest/load/phone.go`, `frontend/src/{api,store,pages,types,lib}/`, `frontend/src/features/{register,profile,scan,menu,admin}/`, `frontend/e2e*/`, `docs/` and `ROADMAP.md` |
| MAP-HERE. Phone map: where the player last scanned, the other spots with a hint, tap-to-place in the admin | St1viG | done | `docs/API.md`, `backend/internal/model/`, `frontend/src/types/` (C0, St1viG's own), `backend/internal/venue/`, `backend/internal/store/`, `frontend/src/features/{map,menu,admin}/`, `frontend/src/store/`, `frontend/src/api/mock/`, `frontend/public/assets/maps/`, `frontend/e2e/`, mock data that builds a `POI` (`features/{display,tablet}/`), `docs/` notes and `ROADMAP.md` |
| MAP-ARROW. Compass arrow from the last scanned spot to a chosen one (after MAP-HERE) | St1viG | done | `frontend/src/features/{map,menu}/`, `frontend/public/assets/maps/`, `frontend/e2e/`, `docs/` notes and `ROADMAP.md` |
| FLAG-PAGE. "Flag captured" page after the design mockup | St1viG | done | `frontend/src/features/result/`, `frontend/src/features/battle/` (`sprites.ts`, `preload.ts`), `frontend/src/pages/AppScreen.tsx` and `lazyScreens.test.ts`, `frontend/public/assets/backgrounds/`, `frontend/e2e/`, `frontend/e2e-real/`, `docs/` notes and `ROADMAP.md` |
| UI-FIGHT-2. The fight screen after the updated design mockup | St1viG | done | `frontend/src/features/battle/` (also listed under DA5, same owner), `frontend/src/lib/bosses.ts` and its test, `docs/` notes and `ROADMAP.md` (`frontend/e2e/` is held by MAP-ARROW and left alone) |
| UI-FIGHT-3. A bigger boss on the fight screen, as large as in the design | St1viG | done | `frontend/src/features/battle/` (`BattleScreen.tsx`, `battle.css`, `battle.test.tsx`; also listed under DA5, same owner), `docs/` notes and `ROADMAP.md` |
| DOOR-OPENING. The title menu's doors open on START, after the updated design mockup | St1viG | done | `frontend/src/features/menu/`, `frontend/public/assets/backgrounds/`, `frontend/e2e/menu.e2e.ts` and `frontend/e2e/README.md`, `docs/` notes and `ROADMAP.md` |
| DEFEAT-PAGE. A page of its own for a player the boss killed | St1viG | done | `frontend/src/features/result/`, `frontend/src/features/battle/Hearts.tsx`, `frontend/src/lib/heart.ts` (new), `frontend/e2e/`, `frontend/e2e-real/`, `docs/` notes and `ROADMAP.md` |
| HUB. The Hub screen behind the title menu's doors, after the design export | St1viG | done | `frontend/src/features/hub/` (new), `frontend/src/features/menu/`, `frontend/src/features/result/OutcomePage.tsx`, `frontend/src/features/scanner/ScannerScreen.tsx`, `frontend/src/pages/`, `frontend/src/App.tsx`, `frontend/src/hooks/usePolled.ts`, `frontend/src/store/gameStore.ts` and `testing.tsx` (a venue request), `frontend/public/assets/maps/`, `frontend/e2e/`, `frontend/e2e-real/`, `docs/` notes and `ROADMAP.md` |
| WOOD. The player app in the wood and parchment look of the seven "wood" design mockups, with player stats on the server for the Camp | St1viG | done | `frontend/src/assets/ui/` (`wood.css`, `fonts.css`, `theme.css`), `frontend/src/components/ui/`, `frontend/public/assets/ui/wood/` (new), `frontend/public/assets/fonts/`, `frontend/tests/`, `frontend/src/features/{menu,hub,dungeons,map,scanner,battle,result,camp,profile}/` (`dungeons/` and `camp/` new), `frontend/src/pages/`, `frontend/src/lib/`, `frontend/src/store/`, `frontend/src/api/mock/`, `frontend/e2e/`, `frontend/e2e-real/`; the stats: `backend/internal/model/` and `frontend/src/types/` (C0, St1viG's own), `docs/API.md`, `backend/internal/{player,game,store}/`; `docs/` notes and `ROADMAP.md` |
| SAVER-PILEUP. Slow saves queue up behind each other, which fails the backend load test in CI | St1viG | done | `backend/internal/store/saver.go` and `saver_test.go` (BE2 is done; `backend/cmd/server/load_test.go` is I6's and is left alone), `docs/` notes and `ROADMAP.md` |
| SCANNER-SHADE. The scanner dims the camera outside the ring, so its text reads in a bright room | St1viG | done | `frontend/src/features/scanner/scanner.css` |
| FASTER-DOORS. A quicker way through the title menu's doors: about 2.7 s from START to the Hub, down from 4.4 s | St1viG | done | `frontend/src/features/menu/` (`doorEntry.ts`, `menu.css`, `menu.test.tsx`), `docs/FINDINGS.md` |
| JB-LOGOS. JetBrains product logos as ink stamps on paper and engravings on wood | St1viG | done | `frontend/src/components/logo/` (new), and a line or two in `frontend/src/features/{menu,battle,result,dungeons,camp}/` (components and their CSS), `docs/` notes and `ROADMAP.md` |
| COMBAT-SOUNDS. Recorded CC0 clips for the seven sounds, from the `combat-sounds` set of moritzbrantner/asset-tooling | St1viG | done | `frontend/src/lib/sound.ts` and its test, `frontend/public/assets/audio/` |
| MUSIC. Background music in the player app | St1viG | done | `frontend/src/lib/sound.ts` and its test, `frontend/src/main.tsx` (one call), `frontend/public/assets/audio/`, `docs/` notes |
| STONE-CODES. The four printed stones open Twin Dragons, Storm Wizard, CLion and PyCharm | St1viG | done | `backend/internal/qr/` (`stones.go` new, `codes.go`), `backend/internal/venue/venue.go` and `venue_test.go`, `backend/cmd/server/app.go` and `wired_test.go`, `docs/` notes |
| BOOTH-SCREEN. The booth's big screen at `/booth`, in the wood look: the code that opens the game, the map of the dungeons and the leaderboard | Mihailo Mitrovic | in progress | `frontend/src/features/booth/` (new), `frontend/public/assets/brand/jetbrains.png` (new: JetBrains' logo, given by the team for the hackathon), `frontend/src/main.tsx` (held by DA1, DA2 and DA3, all Mihailo Mitrovic's) for the `/booth` route, `frontend/src/pages/lazyScreens.test.ts` (FE2 is done: one word, so that the booth may show bosses with the fight's sprite player), `docs/` notes and `ROADMAP.md` |
| DEMO-COOLDOWNS. A button on the booth screen that clears every player's cooldowns, for testing and the demo | Mihailo Mitrovic | done | `backend/internal/game/flags.go`, `backend/internal/game/clock.go` and their tests, `backend/internal/api/admin.go`, `admin_handlers.go` and their tests, `frontend/src/features/booth/`, `docs/` notes and `ROADMAP.md`; not the contract (C0's `docs/API.md`, `backend/internal/model/`, `frontend/src/types/`) |
| STRONGER-HITS. Player damage up by half (defaults only) | St1viG | done | `backend/internal/model/config.go` (the combat defaults), the tests that assumed them, `docs/API.md` (defaults table), `docs/DEMO.md`, `docs/HANDOFF.md`, `docs/FINDINGS.md` |
| README. A root `README.md`: how the game plays, the bosses, the mechanics, the app pages and the architecture, with Mermaid diagrams | St1viG | done | `README.md` (new) |
| Hawk tuah: the cobra's spit shouts and sounds it | St1viG | done | `frontend/src/lib/taunts.ts`, `frontend/src/lib/sound.ts`, `frontend/src/features/battle/` (`BattleScreen.tsx`, `bubble.ts`, `taunts.ts`, `taunts.test.ts`), `docs/FEATURES.md` |
| FLAG-TICKS. A "+N" rises beside a flag on the Hub's and the booth's map when its holder scores (capture and passive points) | St1viG | done | `frontend/src/features/hub/` (`flagTicks.ts`, `FlagTicks.tsx`, `flagTicks.css`, `flagTicks.test.tsx`, all new; `HubMap.tsx`), `frontend/src/features/booth/BoothMap.tsx` (BOOTH-SCREEN, Mihailo Mitrovic's: a hook call and one line, with the team's OK), `frontend/src/features/display/mockDisplay.ts` and its test (DA2 is done: the mock pays passive points), `docs/` notes |

## Points

### C0

- [x] REST endpoints in `docs/API.md`
- [x] WebSocket messages in `docs/API.md`
- [x] Types mirrored in `backend/internal/model/` and `frontend/src/types/`
- [x] Question file format in `backend/data/questions/README.md`, with one sample file
- [x] Admin settings with defaults in `backend/internal/model/config.go`
- [x] Decisions on live updates, storage and player tokens
- [ ] Review by all three team members

### C1

- [x] HTTP server serving `/health` in place of the sample `main.go`
- [x] Vite proxy from the frontend to the backend
- [x] One command per side, matching `CLAUDE.md`

### DA5

- [x] Frame data format and a packer for single frame PNGs
- [x] Placeholder boss, player and flag sheets with frame data
- [x] Workflow that runs the sprite tests
- [x] Real boss art packed (every playable boss; RustRover is shelved)
- [x] IntelliJ IDEA twin dragons packed, and the fight screen plays the boss's attacks on a wrong or missed answer
- [x] CLion lion packed: idle, stomp and scream attacks, three hit reactions
- [x] Fight screen and venue display pick one of CLion's three hit reactions at random on each hit; no extra flash on CLion
- [x] Storm Wizard's attack, hurt and death, the IntelliJ IDEA dragons' death, and PyCharm's cobra (idle, bite, spit, hurt)
- [x] Screen effects that come with the art: the wizard's flash, shake and dimming, the cobra's bite and venom overlays
- [x] Storm Wizard's new lightning death, and the deaths of CLion and PyCharm
- [x] Boss icons: each boss's head alone and its silhouette, built from the idle frame
- [ ] Real player art packed
- [ ] Real flag art packed

### DA6

- [x] Particles: effect definitions, textures and a canvas player
- [x] UI elements: theme, icons, button, panel and health bar
- [x] Fonts: Pixelify Sans and JetBrains Mono
- [x] Preview page for the kit

Sound is optional and was skipped; see `docs/FINDINGS.md`.

### FE1

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] REST client for every endpoint in `docs/API.md`, with typed errors
- [x] WebSocket client: hello, reconnect, silence check, close codes
- [x] Mock server with fake rounds behind the same interface
- [x] Game store: server messages applied to state, clock offset, token and running fight in local storage
- [x] Tests

### FE2

- [x] Router and the `/scan?code=` entry
- [x] App shell: provider, screen picked from the game state
- [x] Mock switch (`?mock` or `VITE_MOCK`) for working without the backend

### FE3

- [x] Username form that registers with the booth code of the scan
- [x] Errors for a taken name, a bad name and an expired code
- [x] Straight into the first fight

### FE4

- [x] Join countdown for a forming round, with the players in it, and a leave button
- [x] Refusals: round in progress, round full, go to our booth, cooldown countdown, flag is yours, paused, closing soon, not started, ended, unavailable

### FE5

- [x] Question with code, answer buttons and a timer
- [x] Boss and player health bars, stacks and crits, with particles and sprites
- [x] Leave button with a warning that it costs points
- [x] Questions that run out of time, and rounds that others are still fighting

### FE6

- [x] Won and captured, won but slower than the holder, died, left, beaten, cancelled

### FE7

- [x] Email and consent form after the first fight
- [x] Profile with score, rank, held flags and cooldowns

### DA1

- [x] Tablet data: pairing, WebSocket snapshot and updates, with fake data for working without the backend
- [x] Rotating QR code for `<PUBLIC_URL>/scan?code=<code>`
- [x] Round forming: countdown and player count
- [x] Round in progress, paused and not started states
- [x] Route `/tablet`
- [x] Tests

### DA4

About 90 questions per boss, 30 per difficulty, about 80% on the language and 20% on IDE features (`topic: ide`). DA4b then grew the four playable pools to 200 each (120 easy, 60 medium, 20 hard; #49 to #52).

- [x] CLion, PyCharm, IntelliJ IDEA, WebStorm: 200 each, 160 language and 40 `ide`, prompts up to 80 characters, choices up to 25, code up to 4 lines of 30
- [x] Code snippets run (clang, python 3.12, java, node, tsc) and compared with the answers; Kotlin snippets (about 15 in IntelliJ IDEA) checked by hand, `kotlinc` was not installed
- [x] `go test -count=1 ./internal/model -run ShippedQuestionPools`

- [x] CLion (`clion`)
- [x] RustRover (`rustrover`)
- [x] PyCharm (`pycharm`)
- [x] IntelliJ IDEA (`intellij-idea`)
- [x] WebStorm (`webstorm`)
- [x] Every pool reviewed, and checked with a Node script that mirrors `QuestionPool.Validate`
- [x] Checked with `go test -count=1 ./internal/model -run ShippedQuestionPools`

### DA2

- [x] Display data: WebSocket snapshot and every display message, with fake data for working without the backend
- [x] Leaderboard
- [x] Venue map with POIs, bosses, flag holders and running rounds
- [x] Message feed
- [x] Live view of a fight: boss sprite, fighters' health and stacks, the open question, particles
- [x] Game status: paused, time of peace, next flag reset, live stats
- [x] Route `/display`
- [x] Tests

### FE-QA

- [x] Browser smoke test of a whole fight on a phone-sized screen, and mobile polish
- [x] Review of the client, store and screens for races and bugs, with regression tests
- [x] Tests that the mock and the client follow `docs/API.md` and the Go model

### DA3

- [x] Admin data: login, admin token, a client for every admin endpoint, with fake data for working without the backend
- [x] Game controls: start, pause, resume, reset map, wipe with confirmation
- [x] POIs: create, edit, delete, boss per POI, map position, tablet pairing codes
- [x] Settings: every value of `Config`
- [x] Schedule: times of peace and the game end
- [x] Prizes: configure places, show winners
- [x] Live stats per POI
- [x] Question pools: list, view and replace a pool
- [x] Route `/admin`
- [x] Tests

### E1

Files only: Caddy, Docker, backup and smoke scripts, and the guide. The Go server is not touched; `docs/DEPLOY.md` lists what it must honour once BE1 and BE2 land.

- [x] Caddyfile: automatic HTTPS, frontend with SPA fallback, `/api/` (WebSocket included) and `/health` to the backend
- [x] `docker-compose.yml` and Dockerfiles: caddy, backend (no CGO), one-shot frontend build, data volume
- [x] `backup.sh` (SQLite copy every N minutes, keep K) and `smoke.sh`
- [x] `docs/DEPLOY.md`: VPS, tunnel for phone tests, booth QR code, event day checklist, list for St1viG
- [x] Validated as far as possible without a server (compose config and script logic only; see `docs/DEPLOY.md`, "Checked and not checked")

### BE1

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Server config from environment variables
- [x] Router with the player and tablet endpoints on service interfaces
- [x] Player and tablet token middleware, and the pairing rate limit
- [x] WebSocket hub: hello, snapshots, publishing, revocation, ping, shutdown
- [x] Server entry point uses the new package, and CI runs the backend tests uncached
- [x] Deployment checklist: error body for unknown `/api/` paths, pairing limit behind a proxy, logs on stdout

### BE5

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Starting health of players and bosses
- [x] Correct answers: damage, stacks and critical hits
- [x] Wrong and missed answers: damage and stack reset
- [x] Damage growing with round time

### E3

- [x] 5 minute demo script: the game, and how it was built with Air
- [x] Slide outline with speaker notes
- [x] Table of measured facts
- [x] Q&A and known gaps
- [x] `docs/AIR_LOG.md` formatting tidied

### FE-E2E

- [x] Playwright (chromium) added to `frontend/`, config with the mock dev server on port 5198, `npm run e2e`, Vitest left off `e2e/`
- [x] Mock options for tests: short join window and no bots, from the query string
- [x] Tests: go to booth, registration, join countdown, won and captured, lost, leaving, every `x-*` refusal
- [x] Tests: dropped connection, pause during a fight, email form, profile
- [x] CI job, under 5 minutes
- [x] `frontend/e2e/README.md`, session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`)

### I4-FE

- [x] `bbMock.restart({ cancelFights })` in the mock (`MockControl`, README): connections drop, running and forming rounds are forgotten, players and scores survive
- [x] Store and UI recover in both cases: snapshot wins over local state, no stuck battle screen, open question gone, countdowns on the new clock, token stays valid
- [x] Tests with fake timers: restart with and without cancelled fights, 5 s offline mid-question, 60 s offline, `visibilitychange` wake, 401 after a wipe
- [x] "I4 test plan for real phones" in `docs/FINDINGS.md` or `docs/HANDOFF.md`
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`)

### FE-PERF

- [x] Baseline: build size (gzip), requests, Lighthouse (mobile, Slow 4G, 4x CPU) for the welcome screen and `?mock=1` battle screen, first question timing, fonts, sprites and particles
- [x] Code split: battle screen, particles and sprite sheets lazy; boss sheet preloaded when the join countdown starts
- [x] Layout shift and font loading fixed
- [x] Contrast (WCAG AA) checked against the theme; theme problems reported for St1viG
- [x] Keyboard reach and accessible names for every control
- [x] Before/after table in `docs/FINDINGS.md`, tests for changed logic
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`)

### BE4

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Question pools loaded from files and replaceable while the server runs
- [x] The same seeded order of questions and choices for everyone in a round, with difficulty rising with the question number
- [x] Each fighter at their own pace, with a timeout per question
- [x] Answers checked on the server

### BE7

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Flags: capture only when faster than the holder
- [x] Passive points with decay and floor
- [x] Capture points, and the penalty for dying or leaving
- [x] Holder block and per-POI cooldown

### I3-DA

The part of I3 that does not need the backend; the rest waits for BE1, BE6 and BE12.

- [x] Look at the display in a browser at 1920x1080, 1280x720 and 3840x2160, and fix the layout
- [x] Kiosk mode: screen kept awake, cursor hidden when idle, full screen on a click
- [x] Check the display against BE1's WebSocket hub (#12)
- [x] Test plan for the display during real fights

### I2-DA

The part of I2 that does not need the backend; the rest waits for BE8 and BE11.

- [x] Click through every admin tab in a browser against the mock, and fix what breaks
- [x] Check the admin panel against BE1's admin auth and routes
- [x] Test plan for I2: pause, resume, flag reset, time of peace and every setting with the real backend

### BE6

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Joining: the join window, at most 5 players, solo or group
- [x] Refused scans
- [x] Fighting: questions that never pause, death, leaving, first kill ends the round, fight time from round start
- [x] Cancelled fights

### BE3

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Player registry: unique usernames, tokens kept only as hashes, lookup, saving and restoring
- [x] Registration with the booth's code, followed by the first fight there
- [x] Email with consent, and the player's profile

### BE9

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] A signed code per POI that rotates, accepting the current and the previous one
- [x] The booth's code, which also registers
- [x] Tablet pairing and tablet tokens
- [x] What a tablet shows, sent again each time the codes change
- [x] `QR_SECRET` in the server config and the deployment

### BE10

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Ranking from the ledger, with shared ranks, as `LeaderboardEntry`s
- [x] Time held at each place, only while the game runs, saved and restored
- [x] Prize standings and winners, with ties and double winners decided
- [x] Stats from fight history and flags
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`)

### BE11a

The state BE11 edits and the other services read: the settings and the POIs. No other package is touched; the lead wires it.

- [x] `Settings`: current config, validation of every setting, change listeners
- [x] `Venue`: POIs with validation, delete, live list for the admin, default booth, restore and export
- [x] Compile-time checks against the interfaces of `game`, `qr` and `player`
- [x] Tests
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`)

### BE2

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] SQLite store (`modernc.org/sqlite`, no CGO): `Open`, `OpenMemory`, schema versioning with a migration hook
- [x] Atomic `Save(ctx, model.State)` and `Load(ctx)`; an empty database loads as the zero `State`
- [x] Debounced `Saver`: many `Changed()` calls become one save, one more save on `Close`
- [x] `Backup(ctx, destPath)` with `VACUUM INTO`
- [x] Decisions: rounds at a restart and passive points for the time the server was down, in `docs/FINDINGS.md`
- [x] Tests: round trips, empty database, concurrency, rollback, migration, saver with a fake clock, restart, backup
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`) and `ROADMAP.md`

### BE11

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Admin auth: login, token, rate limit
- [x] Config, start, pause, resume, reset map, wipe
- [x] POIs: list, set, delete, pair
- [x] Question pools: list, get, replace
- [x] Stats and prizes
- [x] Tests with fakes and compile-time checks
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`) and `ROADMAP.md`

### BE8

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [x] Start, pause and resume; resuming clears flags and cooldowns and keeps points
- [x] Flag reset on its interval
- [x] Scheduled times of peace and game end, with the cutoff before them
- [x] Passive points paid while the game runs, and not while it is paused or over

### BE12

- [x] `game.Feed`: bounded ring of feed events, a publisher wrapper that writes the events from what the game announces
- [x] Display snapshot (`displayAPI.snapshot`) and `GET /api/display`
- [x] Live fight stream and the rule for which fight is featured
- [x] Live pushes to display sockets
- [x] Tests
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`) and `ROADMAP.md`

### BE-WIRE

- [x] Config: `DB_PATH` and questions folder, with tests and `deploy/.env.example`
- [x] Startup: store, saved game or new game, quiz library, services built in order, `api.Deps`
- [x] Goroutines (code rotation, leaderboard timer, hub refresh) and shutdown order
- [x] Saving: `store.Saver` with its snapshot, `Changed()` hooks
- [x] Wiring test over HTTP and WebSocket, with a restart
- [x] Real run of the server and the Vite proxy
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`)

### I6

- [x] Load tool `backend/cmd/loadtest/` and its library of steps, with a test
- [x] One run against a freshly built server (150 players, 10 POIs, 6 waves of 5 full rounds), numbers in `docs/LOAD.md`; no longer or bigger run yet
- [ ] Rate limiter (checked, fixed), hub slow consumers (checked), memory and handles (one short run) done; saver cost at scale and goroutines of the real process not measured
- [x] Bugs found fixed with regression tests (rate limiter)
- [ ] Session notes: `HANDOFF` written; `AIR_LOG` and `FINDINGS` not yet

### I1-E2E

- [x] Harness: real Go server + Vite proxy, `npm run e2e:real`
- [x] Admin: login, short settings, start game
- [x] Player: register, fight via the tablet link, win, capture, email, profile
- [x] Second player loses, death result
- [x] Display: leaderboard, feed, live fight
- [x] Tablet: QR and round state
- [x] Restart on the same DB, dropped server mid-fight, offline banner and recovery
- [x] Bugs found, fixed with tests (none found)
- [ ] CI job (only if headless without extra setup)
- [ ] Session notes: `AIR_LOG`, `FINDINGS`, `HANDOFF` done; `FEATURES` not ticked

### FE8

- [x] Particles placed on the boss and on the player: hit, crit, stack, damage, death, capture; no particles with reduced motion, one canvas, capped, paused in a hidden tab
- [x] Sound: Web Audio effects in `frontend/src/lib/sound.ts`, made after the first gesture, silent without AudioContext
- [x] Mute toggle (Icon kit) saved as `bb.sound`, on the battle and result screens
- [x] Haptics on a wrong answer and on death
- [x] Shared HealthBar checked, session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`)

### BUG-START

- [ ] Reproduced (group-fight test of `e2e-real/journey.e2e.ts`, repeated)
- [ ] Root cause found
- [ ] Fixed in the owning code
- [ ] Stable over repeated runs, notes in `FINDINGS` and `HANDOFF`

### POLISH-1

- [x] Feed: a capture names the spot as well as the boss
- [x] Expired-code screen: wording that fits a normal scan and registration
- [x] Email prompt: "Later" is kept per player across a reload
- [x] Offline and online events show the banner and reconnect at once (without `socket.ts`)
- [x] Session notes (`AIR_LOG`, `FINDINGS`, `HANDOFF`)

### TEST-MODE

- [x] Mock: a ready-made player, no cooldown, holder block or email prompt, and the real question pools
- [x] `?test=1` on the dev server: a menu of spots in place of registration and QR codes, left out of the production build
- [x] Mock calls IntelliJ IDEA `intellij-idea`, as the contract and the sprites do
- [x] Unit and browser tests
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`) and `ROADMAP.md`

### SCANNER

- [x] Reading a scan link out of a QR code, with tests
- [x] Scanner page from the design mockup: camera, frame, errors
- [x] Ways in: welcome, profile, refused scan, failed link
- [x] Browser test with a fake camera
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`) and `ROADMAP.md`

### UI-FIGHT

- [x] Storm Wizard frames packed as the WebStorm boss
- [x] Fight screen laid out like the mockup, on the cave backdrop, for every boss
- [x] Tests, and checked in a browser at phone size

### TITLE-MENU

- [x] Title menu from the design mockup, fitted to phone screens
- [x] START (placeholder map), How to play and Leaderboard screens, and a way to the profile
- [x] Unit and browser tests
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`)

### STATIC-QR

- [x] `STATIC_QR` server setting: spot codes that never change, with tests
- [x] `go run ./cmd/spotcodes`: the links to print, with tests
- [x] Deployment settings, docs and session notes

### MAP-HERE

- [x] A hint per spot: contract, server and saved data
- [x] Admin: hint field and tap-to-place on the map
- [x] Map background from a committed picture, on the phone, the display and the admin panel
- [x] Phone map behind START: the last scanned spot, every spot and its hint
- [x] Tests, and checked in a browser at phone size
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`)

### MAP-ARROW

- [x] Direction between two spots on the map, with the map's north
- [x] Phone compass, with the permission iPhones ask for
- [x] Arrow on the phone map
- [x] Tests, and session notes

### FLAG-PAGE

- [x] "Flag captured" page from the design mockup, with the real fight data
- [x] Wired in: shown after a capture, "Leaderboard" and "To the hub" (the map) buttons
- [x] Unit and browser tests, and checked in a browser at phone size
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`) and `ROADMAP.md`

### UI-FIGHT-2

- [x] The boss's name and health in one bar, the timer beside the hearts
- [x] A bigger boss with its shadow, and the new shading of the cave
- [x] The IntelliJ IDEA boss called Twin Dragons
- [x] Tests and session notes

### UI-FIGHT-3

- [x] No row under the answers: the sound and leave buttons and the last answer sit in the boss area
- [x] The boss frame may be taller than the room left for it, using the empty space around the figure
- [x] Tests, checked in headless Chromium at phone sizes, and session notes

### DOOR-OPENING

- [x] The doors as a layer of their own over the animated entrance
- [x] START opens them, walks in, fades to black and fades the map in; skipped with reduced motion
- [x] Tests, and checked with screenshots in headless Chromium at phone size
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`)

### DEFEAT-PAGE

- [x] The page: the boss that won, the empty hearts, what the death cost and when to come back
- [x] Shown after a death, with "Leaderboard" and "To the hub"
- [x] Unit and browser tests, and checked in a browser at phone size
- [x] Session notes

### HUB

- [x] The Hub: player card, drawn map with a flag per spot, the chosen spot, short ranking and shortcuts, on live data
- [x] The doors and "To the hub" lead to it; the venue map is behind "Dungeons"
- [x] Unit and browser tests, and checked with screenshots in headless Chromium at phone sizes
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`)
- [x] The map made for the demo in place of the mockup's: `hub.webp`, 1200 x 896, four realms and a lake, with the rooms set in `hubMap.ts`

### SAVER-PILEUP

- [x] Cause found in CI's failure and reproduced locally
- [x] Fix in the saver, with a regression test
- [x] Session notes

### BARE-CODES

- [x] The scanner reads a fixed code on its own, with tests
- [x] Docs and session notes

### REGISTER-QR

- [x] Server: registration without a code, with name, email and consent
- [x] Player app: `/register`, the form, the way to it from a refused scan
- [x] Unit, browser and real server tests, docs

### WOOD

- [x] Wood kit: textures, Jacquard 24, shared classes and pixel icons
- [x] Title menu
- [x] Player stats on the server (wins per boss, bosses fought, flags captured and lost, answers, best streak), in the mock too
- [x] Hub, and the Dungeons list with the venue map and compass behind each row
- [x] Scanner and fight screen
- [x] Flag captured and defeat pages
- [x] Camp: ranks, stats with the profile's flags, cooldowns and email, trophies, and the Flex card
- [x] Unit and browser tests, and checked with screenshots at phone size
- [x] Session notes (`AIR_LOG`, `HANDOFF`, `FINDINGS`, `FEATURES`)

### SCANNER-SHADE

- [x] Shade outside the ring, with the header, hint and note above it, checked with a screenshot at phone size

### FASTER-DOORS

- [x] Doors at 16 frames a second, the walk in at 0.9 s and the Hub's fade in at 0.5 s, with the tests

### JB-LOGOS

- [x] `Logo` component: pixel tile with the product's initials, as a stamp and as an engraving, with tests
- [x] Title, fight, result pages, Dungeons and Camp
- [x] Browser tests, screenshots at phone size, session notes

### COMBAT-SOUNDS

- [x] Seven sounds play recorded CC0 clips, with the made sounds as a fallback until they load
- [x] Test that every clip exists, is a WAV and is credited; `FINDINGS` and `FEATURES` updated
- [x] A sound when a fight begins (a door creak after a first listen) (`start`, once per round)

### MUSIC

- [x] Mixkit's "Karma" loops quietly in the player app from the first tap, follows the sound button, pauses when hidden
- [x] Test that the file exists, is an MP3 and is credited

### BOOTH-SCREEN

- [x] `/booth` page: the code to scan with its address and three steps, the drawn map with each spot's boss, flag, holder and fight, the flag reset and the latest news, and the top ten; `?mock=1` and `?url=`
- [x] Arcade look: HUD panels, pixel title with the bosses' heads, scanner sights around the code, high-score table, sparks; still in the wood world of the player app
- [x] Unit tests, screenshots at 1920 x 1080 and 1280 x 720 against the mock, ten lines of scores fit, and the code decodes with the scanner beam over it
- [x] Battle log under the high scores: each hit, critical hit and blow taken from the live answers, the fight's start, the boss beaten, deaths and flags, newest on top; the scores show the top six to make room
- [x] The code opens the registration page, `/register`, which leads to the Hub once the player has a name; the screen fetches the board when someone registers, since the server pushes no snapshot then (checked in headless Chromium against a local server)
- [x] One crown on the high scores, even when several players share the first place
- [ ] Tried on the booth's TV against the real server

### DEMO-COOLDOWNS

- [x] Server: clear every cooldown, keeping flags, points and running fights, and send the players new snapshots
- [x] `POST /api/demo/reset-cooldowns`, with no token, as the team chose
- [x] Button on `/booth`, under the counters at the top right; it says when the cooldowns are cleared or the reset failed
- [x] Tests, and tried against a local server: a player who left a running fight is on cooldown, the button clears it, and the next scan joins
