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
| DA5. Sprites | St1viG | in progress | `art/`, `frontend/public/assets/sprites/` |
| DA6. Particles, UI, fonts, sound | St1viG | done | `frontend/public/assets/` except `sprites/`, `frontend/src/assets/`, `frontend/src/components/ui/`, `frontend/src/components/particles/`, `frontend/src/components/preview/`, `frontend/kit.html`, `frontend/tests/`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.test.json`, and `frontend/package.json` with its lockfile (copied unchanged from C1's pull request) |
| FE1. API client, WebSocket client, mock server, store | dejooo23 | in progress | `frontend/src/api/`, `frontend/src/store/` |
| FE2. App shell and routing | dejooo23 | in progress | `frontend/src/App.tsx`, `frontend/src/main.tsx`, `frontend/src/index.css`, `frontend/src/pages/` |
| BE4. Quiz engine | St1viG | in progress | `backend/internal/quiz/` |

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
- [ ] Real boss art packed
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

- [ ] REST client for every endpoint in `docs/API.md`, with typed errors
- [ ] WebSocket client: hello, reconnect, silence check, close codes
- [ ] Mock server with fake rounds behind the same interface
- [ ] Game store: server messages applied to state, clock offset, token and running fight in local storage
- [ ] Tests

### FE2

- [ ] Router and the `/scan?code=` entry
- [ ] App shell: provider, screen picked from the game state
- [ ] Mock switch (`?mock` or `VITE_MOCK`) for working without the backend

### BE4

Started while C0 waits for its review: every C0 point is done, so the contract is used as written.

- [ ] Question pools loaded from files and replaceable while the server runs
- [ ] The same seeded order of questions and choices for everyone in a round, with difficulty rising with the question number
- [ ] Each fighter at their own pace, with a timeout per question
- [ ] Answers checked on the server
