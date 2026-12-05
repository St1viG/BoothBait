# Mock server

Stands in for the Go server while the backend is not ready: the same endpoints and WebSocket messages as `docs/API.md`, in memory, with the rules of `docs/features/` simplified. The screens do not know the difference, because `createBackend()` in `src/api/index.ts` hands them either one.

## Turning it on

- Open the app with `?mock=1`. The choice is kept in local storage; `?mock=0` turns it off again.
- Or start the dev server with `VITE_MOCK=1 npm run dev`.

The mock keeps its players (not rounds) in local storage under `bb.mock.players`, so a reload keeps the account. Clear site data to start over.

## Scan codes

A scan code is a POI id. Real rules apply to them:

| Code | POI |
|---|---|
| `booth` | Our booth, where players register |
| `pycharm-hall`, `rust-corner`, `web-cafe`, `idea-lab` | Other POIs |
| `expired`, anything unknown | `code_expired`, `invalid_code` |

These always give one refusal, whatever the state, to see each message of the scan screen:

`x-running`, `x-full`, `x-holder`, `x-cooldown`, `x-paused`, `x-closing`, `x-unavailable`, `x-notstarted`, `x-ended`, `x-fighting`

For a link: `/scan?code=x-cooldown&mock=1`.

## Playing

- The join window is 15 s. Bots join a forming round about half the time and race the player, so a group fight and a `beaten` result can happen.
- Questions come from `content.ts`, in the same order for everyone in a round, rising from difficulty 1 to 3.
- Health, damage, crits and escalation use the defaults of `docs/API.md`.

## Switches in the browser console

`window.bbMock` is set while the mock is used:

| Call | Does |
|---|---|
| `bbMock.correctChoice()` | Index of the right answer of the open question, to play a perfect fight |
| `bbMock.dropConnection(ms)` | Drops the connection; it comes back after `ms` (default 2000) with a new snapshot |
| `bbMock.setPaused(true / false)` | Pauses or resumes the game; a pause cancels running fights |
| `bbMock.resetMap()` | Clears flags and cooldowns and cancels fights |
| `bbMock.wipe()` | Forgets all players |

## What it does not do

Tablet and admin endpoints answer `internal` ("the mock does not serve this endpoint"). `GET /api/display` and the display WebSocket role work, with an empty feed. Leaving during the join window costs nothing, since the contract has not decided that yet.
