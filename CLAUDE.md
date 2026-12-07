# BoothBait

2D capture-the-flag booth game for a JetBrains hackathon. Players walk to points of interest around the venue, scan a QR code and fight that spot's JetBrains product boss (CLion, RustRover, PyCharm, ...) in a timed quiz. Rules are in `docs/FEATURES.md` and `docs/features/`.

## Branches

- `main` is the venue game (QR codes at the booth). This branch, `online`, is the online demo built on top of it: frontend on Vercel, API on a server (see "Online demo" in `docs/DEPLOY.md`).
- Merge `main` into `online`, never `online` into `main`. Pull requests for the demo use `online` as their base.
- Whatever the demo adds keeps the venue behaviour by default, so the venue tests keep passing here.

## Rules

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): description`, for example `feat(frontend): add boss health bar`.
- Never add `Co-Authored-By: Claude`, "Generated with Claude Code", or any other AI attribution to commits or pull requests.

## Notes

- `docs/FEATURES.md`: what the game does, as a checklist. Keep it current when features are added, changed, dropped or finished.
- `docs/FINDINGS.md`: discoveries, gotchas and decisions, with the reason for each. Add to it when you learn something a later session needs.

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
