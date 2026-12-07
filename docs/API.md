# API

The contract between the backend and the frontend (roadmap task C0). Game rules are in [`FEATURES.md`](FEATURES.md) and [`features/`](features/).

- **Types:** every request, response and message type is defined in [`backend/internal/model/`](../backend/internal/model/) and generated into [`frontend/src/types/api.gen.ts`](../frontend/src/types/api.gen.ts). Import them from `src/types`. The names below are those types.
- **Changes:** ask the owner of C0. After changing a Go type, run `cd backend && go test ./internal/model -update`; the tests fail while the TypeScript or this file is out of date.

## Conventions

- Every endpoint is under `/api/`, and the WebSocket is `/api/ws`. The frontend dev server forwards `/api/*` and `/health` to the backend.
- Bodies are JSON with camelCase fields. The server rejects unknown fields with `bad_request`.
- A response or message never leaves a field out. An absent value is `null`, and an empty list is `[]`.
- Fields ending in `At` are instants in Unix milliseconds. Fields ending in `Ms` are lengths of time in milliseconds.
- Phone clocks are not trusted. Snapshots carry `serverTime` and WebSocket messages carry `at`, so a client can correct its countdowns.
- The Go server uses `encoding/json/v2` for the model types, which sends nil slices as `[]` and nil maps as `{}`.

## Technical decisions

| Topic | Decision |
|---|---|
| Live updates | WebSocket, from the server to the client only. Players act through the HTTP API, so every action has a clear answer or error |
| Storage | SQLite through `modernc.org/sqlite`, without CGO. What is saved is `State` in `model/state.go` (task BE2) |
| Player token | An opaque random string of at least 128 bits from `crypto/rand`, issued once at registration. The server keeps only its SHA-256 |

## Authentication

Tokens are sent as `Authorization: Bearer <token>`, and on the WebSocket in the first message. They never go in a URL.

| Role | How it gets a token |
|---|---|
| Player | `POST /api/players`. The phone keeps it in local storage. It does not expire; wiping the game revokes it |
| Tablet | `POST /api/tablet/pair` with a pairing code from the admin panel: 6 characters that work once, for 10 minutes. Pairing a POI again revokes its previous tablet |
| Admin | `POST /api/admin/login` with the password in the server's `ADMIN_PASSWORD` environment variable. The token expires. Without the variable, the admin API is off |
| Display | None. It is public and never receives emails |

## QR codes

A tablet shows the link `<PUBLIC_URL>/scan?code=<code>`, where `PUBLIC_URL` is an environment variable of the server. The app opened by the link sends `code` to the server. Only the server reads the code; the client treats it as opaque. A code changes every `rounds.qrRefreshMs`, and the server accepts the current and the previous one.

The booth's code is the exception: it is fixed, so that it can be printed, and it never gives `code_expired`. A tablet at the booth shows the same code.

Codes are signed with the server's `QR_SECRET` environment variable, of at least 16 characters. Without it the key is random, and every code, the printed one included, stops working at a restart.

`TabletSnapshot.qr` is null where a scan could lead nowhere: outside a running game, in the cutoff before a time of peace or the game end, and at a POI without a boss. At the booth it is always there, since new players register at any time.

## Errors

A failed request has an HTTP error status and an `APIError` body: `{"code": "username_taken", "message": "..."}`. A refused scan is not an error: see [`POST /api/scan`](#post-apiscan).

Any endpoint can answer `bad_request` or `internal`, and any endpoint that needs a token `unauthorized`.

| Code | Status | Meaning |
|---|---|---|
| `bad_request` | 400 | The body is not valid JSON of the expected type |
| `unauthorized` | 401 | The token is missing or not valid. Drop it |
| `not_found` | 404 | No such POI or pool |
| `too_many_requests` | 429 | Too many attempts; wait and retry |
| `internal` | 500 | The server failed |
| `invalid_username` | 400 | Not 1 to 20 characters after trimming spaces, or with an invisible character |
| `username_taken` | 409 | Another player has the name; case is ignored |
| `invalid_code` | 400 | Not a code of this game |
| `code_expired` | 410 | The code has changed since; scan again |
| `not_booth_code` | 403 | Registration needs the booth's code |
| `invalid_email` | 400 | Not an email address |
| `consent_required` | 400 | The player did not agree to the email being stored |
| `round_not_found` | 404 | No such round |
| `not_in_round` | 409 | The player is not in the round, or is already out |
| `question_closed` | 409 | The question is not the open one, or its time is up |
| `invalid_choice` | 400 | Not an index into the choices |
| `online_only` | 403 | Only the online demo does this: a fight from a tap, or a Google sign-in |
| `google_disabled` | 503 | The server has no `GOOGLE_CLIENT_ID` |
| `google_invalid` | 401 | Google did not sign the credential for this client, or it has expired |
| `google_taken` | 409 | The Google account already saves another player; sign in with it instead |
| `already_saved` | 409 | The player is already saved with another Google account |
| `account_not_found` | 404 | No player is saved with this Google account |
| `invalid_pairing_code` | 400 | Unknown, used or expired pairing code |
| `wrong_password` | 401 | Wrong admin password |
| `admin_disabled` | 503 | The server has no admin password |
| `invalid_config` | 400 | The message names every bad setting |
| `invalid_state` | 409 | The game is not in a state that allows this |
| `confirmation_required` | 400 | Wiping needs the confirmation word |
| `invalid_poi` | 400 | Bad POI id, name, hint, kind or map position |
| `unknown_boss` | 400 | No question pool has this boss id |
| `booth_exists` | 409 | Another POI is already the booth |
| `poi_busy` | 409 | A round is forming or running at the POI |
| `invalid_pool` | 400 | The pool breaks the [question file format](../backend/data/questions/README.md) |

## Player endpoints

### `POST /api/players`

Registers a player. No token.

- Body: `RegisterRequest`. The player app sends the username, the email and `consent` true, with an empty `code`. With the booth's code, which the load test and older clients send, the email may be empty.
- Answer: `201` with `RegisterResponse`: the token, the profile, and `scan`, which is null without a code. With one it is the result of scanning the booth as the new player, normally `joined`.
- Errors: `invalid_username`, `username_taken`, `invalid_code`, `code_expired`, `not_booth_code`, `invalid_email`, `consent_required`.
- Registration is open at any time. Before the game starts or during a pause, a scan in the answer says so.
- On an online demo server (`GAME_MODE=online`) the username alone is enough: the email is optional, and `profile.needsEmail` is never true.

### `POST /api/scan`

Handles a scanned code, which also starts or joins a fight. The token is optional: without one the player counts as unregistered.

- Body: `ScanRequest`.
- Answer: `200` with `ScanResult`.
- Errors: `invalid_code`, `code_expired`, and `unauthorized` for a token that is not valid.

The first outcome in this table that applies is the answer:

| `outcome` | When | `round` | `retryAt` |
|---|---|---|---|
| `register` | No token, and the code is the booth's | null | null |
| `go_to_booth` | No token, at any other POI | null | null |
| `joined` | The player is already in this POI's round | That round | null |
| `already_fighting` | The player is in a round at another POI | That round | null |
| `not_started` | The game has not started | null | null |
| `paused` | Paused, by hand or by a time of peace | null | End of the time of peace, if scheduled |
| `ended` | The game is over | null | null |
| `closing_soon` | In the cutoff before a time of peace or the game end | null | End of that time of peace; null before the game end |
| `unavailable` | The POI offers no fight, for example without a boss | null | null |
| `holder` | The player holds this flag | null | null |
| `cooldown` | The player is on cooldown here | null | End of the cooldown |
| `round_running` | A round is running here | null | null |
| `round_full` | The forming round has 5 players | null | null |
| `joined` | Otherwise: a new round starts forming, or the player joins the one forming | The round | null |

### `GET /api/me`

Answer: `PlayerSnapshot`, the same as the WebSocket's `player.snapshot`.

The snapshot's `profile.stats` (`PlayerStats`) counts what the player has done, for the Camp page and the sealed dungeons of the app:

| Field | Counts |
|---|---|
| `bossesFought` | Each boss the player has fought, once, in the order first fought. A boss is added when the round starts; a round cancelled in its join window does not count |
| `bossWins` | Fights won, by boss. A boss never beaten is left out. A win counts with or without a capture |
| `flagsCaptured` | Flags the player took |
| `flagsLost` | Flags another player took from them. A flag reset, a pause or "reset map" takes no flag from anyone |
| `answersRight`, `answersTotal` | Right answers, and every answered or missed question |
| `bestStreak` | The most right answers in a row within one fight |

`bossWins` is `{}` and `bossesFought` `[]` for a player who has not fought, never null. The stats are saved, kept by a flag reset and a pause, and cleared with the scores by "wipe".

### `PUT /api/me/email`

- Body: `EmailRequest`. `consent` must be true.
- Answer: `Profile`.
- Errors: `invalid_email`, `consent_required`.
- The address is not verified: it is stored as `unverified`. Sending another replaces it.

The app asks for the email when `profile.needsEmail` is true, after the first fight. A cancelled fight counts.

### `POST /api/rounds/{roundId}/answer`

Answers the open question.

- Body: `AnswerRequest`: `seq` of the question and `choice`, an index into its `choices` from 0.
- Answer: `AnswerResult`. The next question follows on the WebSocket.
- The result says whether the choice was right, never which one is: `correctChoice` is always null.
- Errors: `round_not_found`, `not_in_round`, `question_closed`, `invalid_choice`.

### `POST /api/rounds/{roundId}/leave`

Leaves a forming or running round. In a running round it costs the same points as dying and starts a cooldown. During the join window it costs nothing and starts no cooldown.

- No body.
- Answer: `FightResult` with outcome `left`.
- Errors: `round_not_found`, `not_in_round`.

### `POST /api/pois/{poiId}/fight`

The online demo's scan: the player taps a spot in the app instead of scanning its code. Only a server with `GAME_MODE=online` serves it.

- No body. A token is needed: an online player registers first, with a name alone.
- Answer: `ScanResult`, with the same outcomes in the same order as [`POST /api/scan`](#post-apiscan). `register` and `go_to_booth` never come back, since the player has a token.
- Errors: `online_only` at the venue, where a fight starts only from a scanned code; `not_found` for a POI that does not exist.

### `POST /api/me/google`

The online demo: saves the player's account with a Google account, so that they can sign in again on another device. Only a server with `GAME_MODE=online` and `GOOGLE_CLIENT_ID` serves it.

- Body: `GoogleRequest`: the `credential` Google's sign-in button gave the page, an ID token. The server checks it with Google's keys and keeps only its subject, the account's id: no email, name or picture.
- Answer: `Profile`, with `saved` true. Saving again with the same Google account changes nothing.
- Errors: `google_invalid` for a credential Google did not sign for this client, or that has expired; `google_taken` when the Google account already saves another player (sign in with it instead); `already_saved` when the player is saved with another Google account; `google_disabled` without `GOOGLE_CLIENT_ID`; `online_only` at the venue.

### `POST /api/login/google`

The online demo: signs in the player saved with a Google account, on a new device. No token: the credential is the proof.

- Body: `GoogleRequest`.
- Answer: `RegisterResponse` with a new token, the profile and a null `scan`. The tokens of the player's other devices go on working; past 10 sign-ins, the oldest one ends.
- Errors: `account_not_found` when no player is saved with that Google account; `too_many_requests` after 20 failed sign-ins a minute from one address; `google_invalid`, `google_disabled` and `online_only` as above.

## Display and tablet endpoints

| Endpoint | Token | Body | Answer | Errors |
|---|---|---|---|---|
| `GET /api/display` | none | | `DisplaySnapshot` | |
| `POST /api/tablet/pair` | none | `PairRequest` | `PairResponse` | `invalid_pairing_code`, `too_many_requests` |
| `GET /api/tablet` | tablet | | `TabletSnapshot` | |

## Admin endpoints

All but the login need an admin token.

| Endpoint | Body | Answer | Errors |
|---|---|---|---|
| `POST /api/admin/login` | `LoginRequest` | `LoginResponse` | `wrong_password`, `too_many_requests`, `admin_disabled` |
| `GET /api/admin/config` | | `Config` | |
| `PUT /api/admin/config` | `Config`, whole | `Config` | `invalid_config` |
| `POST /api/admin/game/start` | | `Game` | `invalid_state` |
| `POST /api/admin/game/pause` | | `Game` | `invalid_state` |
| `POST /api/admin/game/resume` | | `Game` | `invalid_state` |
| `POST /api/admin/game/reset-map` | | `Game` | |
| `POST /api/admin/game/wipe` | `WipeRequest` | `Game` | `confirmation_required` |
| `GET /api/admin/pois` | | `AdminPOIList` | |
| `PUT /api/admin/pois/{poiId}` | `POIRequest` | `AdminPOI` | `invalid_poi`, `unknown_boss`, `booth_exists`, `poi_busy` |
| `DELETE /api/admin/pois/{poiId}` | | `204`, no body | `not_found`, `poi_busy` |
| `POST /api/admin/pois/{poiId}/pairing-code` | | `PairingCodeResponse` | `not_found` |
| `GET /api/admin/pools` | | `PoolList` | |
| `GET /api/admin/pools/{bossId}` | | `QuestionPool` | `not_found` |
| `PUT /api/admin/pools/{bossId}` | `QuestionPool` | `PoolSummary` | `invalid_pool` |
| `GET /api/admin/stats` | | `Stats`; poll it | |
| `GET /api/admin/prizes` | | `PrizeList` | |

- `PUT /api/admin/config` replaces every setting, so send all of them, starting from `GET`. Running rounds keep the settings they started with.
- `PUT /api/admin/pois/{poiId}` creates the POI or replaces it. The caller chooses the id of a new one: lower case letters, digits and hyphens. `hint` tells players how to find the spot: at most 120 characters, and it may be empty.
- `PUT /api/admin/pools/{bossId}` replaces the pool; its `bossId` must match the path.
- The game actions:

| Action | Effect |
|---|---|
| `start` | From not started to running, or to paused during a time of peace. `invalid_state` if `schedule.gameEndAt` has passed |
| `pause` | From running to paused. Running fights are cancelled |
| `resume` | From paused to running. All flags are removed and all cooldowns cleared; points stay. A time of peace that is on is skipped, up to when it was to end |
| `reset-map` | Removes all flags and clears all cooldowns; points stay. Running fights are cancelled |
| `wipe` | `{"confirm": "WIPE"}`. Cancels fights and deletes players, points and history. Settings, POIs, pools and tablet pairings stay, and the game is not started |

- The flag reset counts a full `rounds.flagResetIntervalMs` from the start, a resume, "reset map", a reopened game or a change of the interval.
- The game ends at `schedule.gameEndAt` only, so an admin ends it by hand by setting that to now. If the end is moved later or removed, the game runs again, with scores and flags kept.
- Flags earn passive points only while the game is running and the server is up.

## WebSocket

`GET /api/ws`, upgraded to a WebSocket. Every message is one JSON text frame.

### Connecting

1. Within 5 seconds the client sends a `Hello`: `{"type": "hello", "role": "player", "token": "..."}`. The role is `player`, `tablet` or `display`; the display sends `"token": null`.
2. The server answers with the role's snapshot, then sends updates.
3. It closes with `4400` if the first message is missing or malformed, and with `4401` if the token is not valid, in which case the client drops the token.

The client sends nothing else. Nothing is replayed: after reconnecting, the new snapshot is the truth. A lost connection never pauses a fight or removes a player from it; questions keep coming and missed ones cost health.

### Messages

Every message from the server is an `Envelope`: `{"type": "...", "at": 1765000000000, "data": {...}}`. In TypeScript, `ServerMessage` narrows `data` by `type`.

| `type` | `data` | Sent to | When |
|---|---|---|---|
| `player.snapshot` | `PlayerSnapshot` | The player | After the hello; when score, rank, flags, cooldowns or email change outside a fight; after `game.reset` |
| `tablet.snapshot` | `TabletSnapshot` | The tablet | After the hello; on a new QR code, and when the game or the POI's round changes |
| `display.snapshot` | `DisplaySnapshot` | Displays | After the hello; when the map, leaderboard or stats change; after `game.reset` |
| `round.updated` | `Round` | Its players and displays | Round forming, a player joining, the start, health and stacks, the end |
| `question` | `RoundQuestion` | That player and displays | Each new question |
| `answer.result` | `AnswerResult` | That player and displays | Each answered or missed question |
| `fight.result` | `FightResult` | That player | The moment they are out of a round |
| `flag.captured` | `POI` | Everyone | A flag changes hands |
| `feed.event` | `FeedEvent` | Displays | Something worth showing happened |
| `game.updated` | `Game` | Everyone | Start, pause, resume, end, or a change of the schedule |
| `game.reset` | `GameReset` | Everyone | Flags and cooldowns were cleared; a snapshot follows |
| `ping` | `Ping` | Everyone | Every 10 seconds. Reconnect after 25 seconds of silence |

The player who answers gets the same `AnswerResult` twice, as the HTTP answer and as a message. Use `roundId`, `playerId` and `seq` to count it once.

## How a fight goes

1. `POST /api/scan` answers `joined`. The round is `forming` until `startsAt`.
2. At `startsAt` the round is `running` and each fighter gets a `question` with `seq` 1.
3. Each fighter moves through the same sequence, with the same order of choices, at their own pace. An answer, or `deadlineAt` passing, gives an `answer.result` and then the next question.
4. A fighter who dies or leaves gets `fight.result` at once; the others go on.
5. The first kill ends the round: the winner gets `won`, everyone still fighting gets `beaten`. If all fighters die or leave, the round ends with `no_survivors`. Of two kills with the same fight time, the one the server handles first wins.
6. A pause, a flag reset, "reset map", the game end or a wipe ends the round with `cancelled`: no points change and no cooldown starts.

A player who leaves during the join window is no longer among the round's `fighters`, and may scan again. A server restart forgets the rounds that are forming or running: no points change and no cooldown starts, and the next snapshot has no round.

How the settings in `Config.combat` apply:

- Question `seq` has difficulty `1 + (seq - 1) / questionsPerDifficulty`, rounded down, and at most 3.
- A correct answer adds a stack and damages the boss by `correctDamage`, or by the damage of the highest entry of `critTiers` whose `minStacks` the new stack count reaches.
- A wrong answer costs the player `wrongDamage`, a missed question `missedDamage`. Both reset the stacks.
- Damage to both sides is its base value plus `damageGrowthPercent` percent of it for every full `escalationStepMs` since the round started.
- A boss starts with `bossHealthByBoss[bossId]`, or `bossHealth` without an entry.

## Settings

`Config`, with the defaults of `DefaultConfig()` in `model/config.go`. Health, damage, crits, escalation, points, question time and QR refresh are placeholders until the balance task (I5).

| Setting | Default |
|---|---|
| `rounds.joinWindowMs` | `15000` |
| `rounds.questionTimeMs` | `8000` |
| `rounds.cooldownMs` | `900000` |
| `rounds.fightCutoffMs` | `180000` |
| `rounds.flagResetIntervalMs` | `7200000` |
| `rounds.qrRefreshMs` | `10000` |
| `combat.playerHealth` | `100` |
| `combat.bossHealth` | `130` |
| `combat.bossHealthByBoss` | `{}` |
| `combat.correctDamage` | `15` |
| `combat.critTiers` | `[{"minStacks":3,"damage":25},{"minStacks":6,"damage":35}]` |
| `combat.wrongDamage` | `20` |
| `combat.missedDamage` | `10` |
| `combat.escalationStepMs` | `20000` |
| `combat.damageGrowthPercent` | `25` |
| `combat.questionsPerDifficulty` | `4` |
| `scoring.capturePoints` | `100` |
| `scoring.deathPenaltyPoints` | `50` |
| `scoring.passivePointsPerMinute` | `10` |
| `scoring.passiveFloorPointsPerMinute` | `2` |
| `scoring.passiveDecayPoints` | `1` |
| `scoring.passiveDecayEveryMs` | `300000` |
| `schedule.gameEndAt` | `null` |
| `schedule.peaceWindows` | `[]` |
| `prizes` | `[]` |

The number of players in a round, 5, is a rule and not a setting. `rounds.fightCutoffMs` of 0 turns the cutoff off.

A new online demo (`GAME_MODE=online`, an empty database) starts from `OnlineConfig()` instead: the same settings with `rounds.joinWindowMs` 5000, `rounds.cooldownMs` 60000 and `rounds.flagResetIntervalMs` 86400000 (a day), since a visitor plays for a few minutes, mostly alone. The admin can change them like any other. A saved config always wins.

## Not decided yet

The contract fits either answer to each of these. Do not pick one in code without asking.

| Question | Where it would show |
|---|---|
| Does the booth have a flag? | `capturable`; without one a win is `no_flag` |
| Which fight is streamed? | `DisplaySnapshot.featuredRoundId`; the server sets it to the running round with the most fighters still in, then the oldest (see `docs/FINDINGS.md`, BE12), and the display follows it |
| Are questions also about IDE features? | `PoolQuestion.topic` |
| Who gets a prize on a tie, or for two places? | `PrizePlace.winnerIds` |
| Hot zones | `POI.capturePoints` and `FlagHolder.passivePointsPerMinute` |
