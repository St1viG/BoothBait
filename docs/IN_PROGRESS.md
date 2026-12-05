# In progress

Which tasks from `ROADMAP.md` are being worked on, and which files they hold. Check here before editing: files listed under a task that is not done belong to that task's owner.

## Keeping this file current

- **Starting a task:** add it to the table with its owner, files and points, and mark it `(in progress, name)` in `ROADMAP.md`.
- **Finishing a point:** check it below right away, in the same commit as the work.
- **Changing files:** if a task needs files that are not listed, add them to its row first, and only if no other task holds them.
- **Finishing a task:** once every point is checked, set its state to `done` and check it in `ROADMAP.md`. Its files are then free.

## Claimed files

| Task | Owner | State | Files and folders |
|---|---|---|---|
| C0. API contract and shared types | St1viG | in progress | `docs/API.md`, `backend/internal/model/`, `frontend/src/types/`, `backend/data/questions/README.md` and the sample question file |
| C1. Dev setup | St1viG | in progress | `backend/cmd/server/`, `frontend/vite.config.ts`, `frontend/vite.config.test.ts`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/tsconfig.node.json`, `.github/workflows/ci.yml` |
| DA5. Sprites | St1viG | in progress | `art/`, `frontend/public/assets/sprites/` |
| DA6. Particles, UI, fonts, sound | St1viG | in progress | `frontend/public/assets/` except `sprites/`, `frontend/src/assets/` |

## Points

### C0

- [ ] REST endpoints in `docs/API.md`
- [ ] WebSocket messages in `docs/API.md`
- [ ] Types mirrored in `backend/internal/model/` and `frontend/src/types/`
- [ ] Question file format in `backend/data/questions/README.md`, with one sample file
- [ ] Admin settings with defaults in `backend/internal/model/config.go`
- [ ] Decisions on live updates, storage and player tokens
- [ ] Review by all three team members

### C1

- [x] HTTP server serving `/health` in place of the sample `main.go`
- [ ] Vite proxy from the frontend to the backend
- [ ] One command per side, matching `CLAUDE.md`

### DA5

- [ ] Boss sprites with frame data
- [ ] Player sprites with frame data
- [ ] Flag sprites with frame data

### DA6

- [ ] Particles
- [ ] UI elements
- [ ] Fonts
- [ ] Sound (optional)
