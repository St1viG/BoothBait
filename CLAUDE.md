# BoothBait

2D capture-the-flag booth game for a JetBrains hackathon. Players walk to points of interest around the venue, scan a QR code and fight that spot's JetBrains product boss (CLion, RustRover, PyCharm, ...) in a timed quiz. Rules are in `docs/FEATURES.md` and `docs/features/`.

## Rules

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): description`, for example `feat(frontend): add boss health bar`.
- Never add `Co-Authored-By: Claude`, "Generated with Claude Code", or any other AI attribution to commits or pull requests.
- Before starting any work, check that it is not already done or being done, so the same thing is not built twice. Run `git fetch`, then look at `docs/IN_PROGRESS.md` and `ROADMAP.md` on `origin/main`, the open pull requests (`gh pr list`), the remote branches and `git worktree list`: a claim may exist only on a branch that is not merged yet. If it is already done or someone else is on it, do not start it: say who has it and where, and ask how to proceed.
- Check `docs/IN_PROGRESS.md` before editing, and leave files held by someone else's task alone.
- As soon as a point of a task is done, update its state in `docs/IN_PROGRESS.md`, in the same commit as the work. Do the same when a task starts or finishes.

## Session notes

Read these before starting work, and update them when you learn something a later session needs.

- `docs/FEATURES.md`: what the game does, as a checklist. Keep it current when features are added, changed, dropped or finished.
- `ROADMAP.md`: planned work and progress.
- `docs/IN_PROGRESS.md`: tasks being worked on, their owners, files and finished points.
- `docs/HANDOFF.md`: comments for the next session, such as where work stopped and what comes next.
- `docs/FINDINGS.md`: discoveries, gotchas and decisions, with the reason for each.
- `docs/NOTES.md`: anything else worth keeping.

## Layout

- `backend/`: Go server. Entry point is `backend/cmd/server`, packages live in `backend/internal`.
- `frontend/`: React + TypeScript app built with Vite.
- `frontend/public/assets/`: assets the game loads by path (sprites, tilesets, maps, particles, audio, fonts). Keep each sprite sheet next to its frame data.
- `frontend/src/assets/`: assets imported by React components.
- `art/`: source art files and the sprite packer, not shipped. The sheets in `frontend/public/assets/sprites/` are generated: after changing frames, run `cd art && npm ci && npm run build && npm test` (see `art/README.md`).
- `docs/`: documentation.

## Commands

- Backend: `cd backend && go run ./cmd/server`
- Frontend: `cd frontend && npm install && npm run dev`
- Backend checks: `cd backend && gofmt -l . && go vet ./... && go test -count=1 ./...`
- Frontend checks: `cd frontend && npm run build && npm run lint && npm test`
