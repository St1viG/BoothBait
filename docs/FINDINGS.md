# Findings

## Decisions (2026-12-05)

- **PyCharm's right answer is always "A" (demo aid, 2026-12-06).** Asked for by the team so the presentation can show a win against the snake without hunting for answers. `quiz.AnswerFirstBosses` in `backend/internal/quiz/answer_first.go` lists the bosses whose choices are not shuffled, and the mock server does the same for `pycharm`. The other bosses still shuffle. Remove the boss from that map (and the one `pycharm` check in `frontend/src/api/mock/server.ts`) to play fairly again. Players can notice the pattern, so this is not for the event itself.
- **POI QR codes are shown on tablets and update dynamically.** A static code could be shared and used remotely.
- **Players register with a username first, and an email after their first fight once they have points.** Replaced: the email is asked for after the first fight whatever the score, since scores can be negative (see below).
- **The live view needs no special protection against leaking questions.** The question pool is planned to be large.
- **Boss health scales with squad size.** Replaced: squads are gone, and each player fights their own copy of the boss (see the round rules below).
- **Answers are checked on the server.** This is a must.

## Decisions (2026-12-05, game rules)

- **A solo player captures a flag by killing the boss faster than the current holder.** Recapturing needs more than a kill, so holding a flag means something.
- **In a squad fight, the player who dealt the most damage captures the flag.** A last hit is luck, damage reflects the work.
- **Passive points stay.** Holding a flag keeps paying off between fights.
- **Bosses are configurable.** CLion, RustRover and PyCharm are examples; organizers should be able to pick from more.
- **All flags reset every 3 hours, and points are kept.** Late arrivals get a fresh map.
- **Fight rounds last 1 minute, with a 10 to 15 second join window.** Short rounds keep players moving through the booth game. Replaced: rounds have no time limit and the join window is 15 seconds (see below).
- **The 15 minute cooldown is per POI.** Players can keep playing at POIs where they have not fought recently.
- **The QR code refreshes every few seconds.** A code that stays valid longer can be screenshotted and shared for remote fights.
- **State is kept on the server, with a local copy on the phone.** The server is the source of truth because players can edit local storage; the local copy only bridges short connection drops.
- **Players lose points only when they die.** Wrong and missed answers cost health, not points. Refined below: leaving a fight costs the same as dying.
- **The admin panel configures everything.** Booth staff have no technical background.
- **Development uses several JetBrains Air agents, with Claude as the runner.** Using Air is required by the challenge and must be shown in the demo.

## Decisions (2026-12-05, round rules)

These replace the squad capture rule and the 3 hour reset above.

- **A round has at most 5 players, and each fights the boss on their own.** Only the fastest kill wins the round. There is no shared damage or shared reward, which keeps the rule the same for every player and closes the gap where friends could join each other's fights to skip the time rule.
- **Killing the boss is the only way to earn points in a fight.** Passive points from a held flag are the other source. If nobody kills the boss, nobody earns points and the flag stays as it is.
- **To take a held flag, the winner must also beat the holder's time.**
- **Flags reset every 2 hours, on their own clock.** The reset also limits how long one very fast run can lock a flag, so the holder's time does not ease.
- **A player who scans during a running round sees that a fight is in progress, with no queue.** A queue adds complexity for little gain in short rounds.

## Decisions (2026-12-05, group fights, pause and reset)

These refine the round rules above.

- **The join window is 15 seconds, and a round can start with one player.** Nobody has to join, so a lone player is never stuck waiting.
- **A round with one player is a solo fight; with 2 to 5 players it is a group fight.** Each player still fights the boss 1 on 1.
- **A group fight ends at the first kill, and everyone still alive gets 0 points.** Once someone has killed the boss nobody else can win, so the others stop fighting instead of risking points for nothing.
- **Losing a solo fight gives negative points.** A solo player has no one to race, so the risk of losing points is what keeps the fight meaningful. Refined below: points are lost only on death.
- **Resuming after a pause resets everything except points.** All flags are removed and all cooldowns are cleared, so play restarts on a fresh map without wiping what players earned.
- **The 2 hour flag reset also clears cooldowns.** It is the same kind of fresh start as a pause.

## Decisions (2026-12-05, rounds without a time limit)

These replace the 1 minute round above.

- **A round has no time limit. It ends when the boss is killed or every player in it has died.** Missed answers cost health too, so a round cannot run forever. Refined below: questions escalate, and players can leave.
- **Wrong and missed answers cost health, never points. Points are lost only when the boss kills the player, in a solo or a group fight.** One rule for both fight types, and a bad answer is already punished through health.
- **A score never goes below zero.** Changed on 2026-12-06 at the request of the team: the penalty takes only the points a player has (`PointsDelta` shows what was really lost), and a saved negative score loads as zero. This replaces the earlier rule that a score can go below zero. The cost is that a player with no points loses nothing by dying or leaving, so a free fight against a boss is possible for them.

## Decisions (2026-12-05, refused scans, leaving, pause and prizes)

- **A scan during a running round, or into a full forming round, tells the player to wait for the round to end.** There is still no queue, but the player knows why they cannot join.
- **Unregistered players are sent to our booth, where they create an account and play their first fight.** The booth is where players learn the game, and it brings them to our stand.
- **A player on cooldown sees a countdown for that boss, and a flag holder is told the flag is already theirs.** A refused scan should always say why and for how long.
- **A player can leave a fight, for 0 points and a cooldown.** Leaving is a way out without the death penalty, but the cooldown stops it from being used to retry right away. Replaced: leaving costs the same as dying (see below).
- **A cooldown starts as soon as the player is out of the round.** A player who dies early or leaves should not wait for the others to finish.
- **Questions never pause, even when the connection drops.** Pausing would let a player buy time by going offline.
- **The longer a round runs, the harder the questions and the more damage they deal to both sides.** This keeps rounds short without a time limit, so a POI is not blocked for long.
- **A pause and a time of peace are the same thing.** No fights and no passive points while paused; resuming removes all flags and clears cooldowns, and points are kept. One mechanism is simpler for staff.
- **Prizes go to the players who held each leaderboard place the longest.** This rewards staying on top over the whole event, not just being there at the last moment.
- **The email is asked for after the first fight, whatever the score.** A first fight can end with a negative score, and the player should not miss the email step because of it.

## Decisions (2026-12-05, leaving, fight time and questions)

- **A player can leave a fight at any time, but leaving costs the same points as dying.** With leaving free, a player could leave whenever their health got low and never lose points, which would make the death penalty and negative scores pointless.
- **A player's time is the time it took to kill the boss, measured by the server from round start to the killing answer.** The same time decides who is first in a group fight and whether the winner beats the flag holder. The server measures it because the phone cannot be trusted.
- **All players in a round get the same questions in the same order.** Different questions would make the race unfair.

## Decisions (2026-12-05, dev setup)

- **Every backend endpoint, the WebSocket included, goes under `/api/`; `/health` is the one exception.** The Vite dev server forwards only those paths to the backend and serves everything else itself.
- **The Vite proxy keeps the browser's `Host` header (`changeOrigin` is off).** The backend can then refuse cross-origin WebSocket connections by comparing `Origin` with `Host`.
- **The backend listens on `:8080` and the proxy targets `http://localhost:8080`.** Change them with the `ADDR` and `BACKEND_URL` environment variables, for example when two worktrees run at once.
- **The dev server listens on localhost only.** To test from a phone, run `npm run dev -- --host`.
- **Frontend tests use Vitest (`npm test`).** It reuses the Vite config, and later frontend tasks can use it for their own tests.
- **GitHub Actions builds and tests both sides on pull requests and pushes to `main`.** Several people and agents commit in parallel, so a broken build should show up within minutes. It is one small workflow on purpose.

## Decisions (2026-12-05, DA6: UI kit, particles and fonts)

- **The art style is made later, by St1viG.** DA6 ships plain placeholders, and everything that gives them their look (theme values, icon shapes, particle textures) can be replaced without code changes. See `frontend/src/assets/ui/README.md`.
- **Fonts are Pixelify Sans for titles and buttons and JetBrains Mono for questions and code.** Both are under the SIL Open Font License and are served from our own files, so the venue game does not depend on a font service.
- **Sound was skipped.** It was optional, and is still an undecided idea.
- **DA6 includes a small kit of code, not only asset files.** `Button`, `Panel`, `HealthBar` and `Icon` are in `frontend/src/components/ui/`, the particle player in `frontend/src/components/particles/`, so the FE and DA screens can drop them in.
- **Particles are drawn on a canvas by our own small player.** The game needs six short bursts, so a particle library would add weight to phones for little gain.
- **Font ligatures are off.** Pixelify Sans draws "fi" and "fl" as unreadable shapes ("fight" looked like "Aght"), and JetBrains Mono merges `!=` and `=>`, which would mislead players reading quiz code.

## Gotchas (2026-12-05, DA6)

- **`npm run build` does not bundle the kit until a game screen imports it.** `frontend/tests/kit-build.test.ts` builds the preview page, `kit.html`, so a broken kit still fails `npm test`.
- **Tests that need Node, such as the asset checks, go in `frontend/tests/`.** `tsconfig.test.json` gives them Node types; `tsconfig.app.json` leaves test files out, so Node globals do not leak into app code.

## Decisions (2026-12-05, sprites)

- **Sprite sheets are built from one PNG per frame in `art/frames/`.** That is how the generated art arrives, and the build writes the frame data, so nobody keeps it by hand.
- **An animation without frames gets a placeholder drawn in code.** The other tracks can build against complete sheets now, and the art can arrive piece by piece.
- **Frame sizes are fixed per kind (boss 256, player 192, flag 128 pixels) and larger art is shrunk.** Image generators produce large pictures, a row of 1024 pixel frames is wider than the 4096 pixels phones can be relied on to load, and fixed sizes keep layouts stable.
- **A boss is a creature for its product combined with a logo tile with the product initials.** The team may use JetBrains branding.
- **Players are one hero in five colors.** A round has at most 5 players, so the live view can tell them apart. Each color needs its own art, because recoloring arbitrary pictures also recolors skin and props.
- **Committed sheets are compared by pixels, not bytes.** Another zlib version can compress the same picture differently.
- **The sprite tests have their own workflow, `.github/workflows/art.yml`.** `ci.yml` belongs to C1, and separate files let both land without a conflict.
- **Boss sprites are named by the contract's boss ids, and a test compares them with the list in `backend/data/questions/README.md`.** Sprites and contract were written in parallel, and IntelliJ IDEA ended up as `intellij` on one side and `intellij-idea` on the other.

## Decisions (2026-12-05, cutoff, cancelled fights, resets, admin and pacing)

- **Nobody starts or joins a fight in the last minutes before a scheduled time of peace or game end (3 minutes by default).** A player should not begin a fight that closing time is about to cut off. The 2 hour flag reset has no cutoff.
- **A fight still running when a pause, a flag reset, "reset map" or the game end happens is cancelled, with no points and no cooldown.** The cutoff cannot cover everything, since fights have no time limit and an admin can pause without warning, and a player should not pay for either.
- **Admins have two resets: "reset map" and "wipe game".** A fresh map during the event must not risk anyone's points, and clearing everything should not need a developer. A wipe keeps settings, POIs, question pools and tablet pairings.
- **The admin panel is protected by one shared password from a server environment variable.** The game is on a public address, and per-staff accounts would need account management for little gain.
- **A wrong or missed answer resets stacks.** A stack rewards an unbroken chain of correct answers.
- **A player is in at most one fight at a time.** A player can only stand at one POI, and the app has one fight to follow.
- **Players move through the shared question sequence at their own pace.** Speed pays off in a race, and everyone still meets the same questions in the same order. Difficulty therefore rises with the question number, and damage with round time.
- **Usernames are unique.** They name players on the leaderboard and in the feed.

## Decisions (2026-12-05, API contract)

- **Live updates go over a WebSocket, from the server to the client only; player actions are HTTP requests.** Each action gets a clear answer or error, and a reconnect only needs a fresh snapshot, with no replay.
- **State is saved in SQLite through `modernc.org/sqlite`.** It needs no CGO, so the server stays easy to build and host.
- **A token is an opaque random string, sent as a Bearer header and in the first WebSocket message, never in a URL; the server keeps only its hash.** URLs end up in logs and history, and a leaked database should not let anyone play as someone else.
- **The TypeScript types are generated from the Go types in `backend/internal/model/`.** Types mirrored by hand drift without anyone noticing; a test fails when the generated file is out of date.
- **Every endpoint is under `/api/`.** The frontend dev server forwards only `/api/*` and `/health` (task C1).

## Gotchas (2026-12-05, API contract)

- **Run the backend tests with `go test -count=1 ./...`.** Some model tests read `docs/API.md` and the generated TypeScript file, which are outside the Go module, so Go's test cache keeps reporting a pass after they change.
- **Encode the model types with `encoding/json/v2`.** Version 1 sends a nil slice as `null`, which the TypeScript types do not allow.
- **Preset `AnswerRequest.Choice` to -1 before decoding.** A missing field would otherwise be read as the first choice.

## Decisions (2026-12-05, FE1: player app client and store)

- **The app talks to a `Backend` (`api` and `live`), and the mock implements the same interface as the real client.** Screens never know which one they use, so switching to the real server in I1 changes no screen. `?mock=1` turns the mock on and keeps the choice; see `frontend/src/api/mock/README.md`.
- **The store is a plain external store (`useSyncExternalStore`) with a pure reducer in `src/store/state.ts`.** No state library is needed for one player's state, and a pure reducer is easy to test against every message in `docs/API.md`.
- **The screen is chosen from the state, not from the URL.** The URL only matters for entering through `/scan?code=...`; what the player sees afterwards follows the round, result and scan in the store, so a reload or a reconnect always lands on the right screen.
- **Countdowns use the server's clock.** The store estimates the offset from every message and keeps the largest of the last 8 samples, because a delayed message can only make the offset look smaller.
- **A fight result is shown until the player has seen it, and the id of the last seen one is kept in local storage.** A snapshot carries `lastResult` every time, so without that memory a reload would show the same result again. A result also reaches the app twice (HTTP and WebSocket) and is ignored after it was seen.
- **Local storage holds only the token, the last seen result id and a hint of the running fight.** None is trusted: the hint only chooses what to draw until the first snapshot.
- **The WebSocket reconnects by itself with a growing delay, and replaces a connection after 25 s of silence or when a woken phone has heard nothing for 12 s.** Phones that sleep leave sockets that look open; `close` code 4401 drops the token and 4400 is not retried.

## Gotchas (2026-12-05, FE1)

- **The booth code may expire while a new player types a username.** The server accepts the current and previous code, so with `qrRefreshMs` 10 s the form has about 10 to 20 s. The app shows "scan again" on `code_expired`. If it happens in practice, the booth code should be fixed (open question in `docs/API.md`) or registration should accept older codes; ask St1viG (C0).
- **Tests of anything with the mock need `vi.advanceTimersByTimeAsync(1)`, not `0`.** A message scheduled with zero delay by a handler that ran at zero delay needs one more tick.

## Decisions (2026-12-05, question pools)

- **About 80% of boss questions are about the language and 20% about IDE features (`topic: ide`).** The booth is JetBrains', so some questions should show off the IDE, but most players know the language better than the shortcuts.

## Decisions (2026-12-05, POI tablet)

- **The tablet draws its QR code with `uqr` as an SVG path.** `uqr` is small, has no dependencies and ships types, and an SVG stays sharp on any tablet without injecting HTML.
- **The tablet reads only the WebSocket, not `GET /api/tablet`.** The server sends a full `tablet.snapshot` after the hello and on every QR, game or round change, so polling adds nothing.
- **`/tablet` is picked in `main.tsx`, before the player app's store is made.** The tablet has its own token (`bb.tabletToken`) and must never act as a player.

## Gotchas (2026-12-05, POI tablet)

- **Tablets do not get `round.updated`.** Per `docs/API.md` they get a new `tablet.snapshot` instead, so the forming and running views only change when the server sends one.
- **FE1's mock does not serve tablets, so the tablet has its own.** Open `/tablet?mock=1` for a looping round, or `?mock=paused`, `peace`, `ended`, `no_boss`, `closing_soon` or `full` for a fixed state; see `mockTablet.ts`.

## Decisions (2026-12-05, venue display)

- **Without a `featuredRoundId` from the server, the display streams the running fight with the most players still in, then the oldest; then a forming round; then the last fight for 8 seconds after it ends.** A full fight is the most fun to watch, and the oldest one is closest to its end. The server can override it once someone decides.
- **The live fight shows the question of the fighter furthest along.** Everyone in a round gets the same questions in the same order, so the leader's question is the one the others meet next.
- **The display keeps ended rounds and recent answers outside the snapshot.** A new `display.snapshot` only has forming and running rounds, and the live view should still show how a fight ended and play its hit effects.

## Gotchas (2026-12-05, venue display)

- **FE1's mock only has live rounds while a player fights, so the display has its own simulation.** Open `/display?mock=1`; `createDisplaySim` is seeded, so tests see the same fights every time.

## Decisions (2026-12-05, FE-QA: review of the player app)

- **The reducer ignores a snapshot or a scan answer older than the newest fight event it has applied (`eventAt`).** The HTTP snapshot and the WebSocket messages race, and an old snapshot could bring back an ended round or a question already answered. The first snapshot is always accepted so that boot finishes.
- **A tap answers the question it was made on.** `answer(choice, seq)` refuses a `seq` that is no longer open, so a tap that lands as the next question arrives is not sent for it.
- **Any request answered `unauthorized` signs the player out.** After a wipe the token is dead, and it must not leave the player stuck on a screen whose requests all fail.
- **A `finishing` screen covers the gap between the player being out of the round and `fight.result` arriving.** Without it the profile or the email prompt flashed for a moment. If the result has not come after 1.5 s the app asks the server for it again.

## Gotchas (2026-12-05, FE-QA)

- **The clock offset takes the largest of the last 8 samples, so a phone clock that is corrected stays wrong for up to 8 messages (about 80 s).** Left as is, except after a reconnect: see "Decisions (2026-12-05, I4)".

## Decisions (2026-12-05, BE1: API and WebSocket)

- **The player and tablet handlers live in `backend/internal/api` and call small interfaces (`services.go`).** No roadmap task owned the handlers; BE3, BE6 and BE9 now only implement the interfaces, and the API is tested with fakes.
- **A missing service answers `internal` (WebSocket close 1011), never `unauthorized` or 4401.** A client drops its token on those.
- **The WebSocket uses `github.com/coder/websocket`.** It is safe for concurrent writes and refuses pages of other origins; the server accepts its own host and the origin of `PUBLIC_URL`.
- **The server reads only `ADDR`, `PUBLIC_URL` and `ADMIN_PASSWORD` from its environment.** Game settings are left to the admin panel, so there is one place to change them.
- **A connection joins the hub before its snapshot is built.** Nothing published in between is lost. A client may get a message older than the snapshot, followed by the newer ones.
- **A client that falls 256 messages behind is disconnected (1013) rather than waited for.** Publishing never blocks, so game code may publish while holding its lock.
- **Pairing allows 10 failed attempts a minute per client address.** From a peer on a loopback or private address, taken to be a proxy such as Caddy, the client is the last entry of `X-Forwarded-For`. Clients behind one public address, such as the venue's Wi-Fi or a tunnel, still share the limit, since a pairing request has nothing else to tell them apart. A phone on the same local network as a server without Caddy, as with `npm run dev -- --host`, can send a made-up header.
- **An unknown path under `/api/` answers an `APIError` by wrapping the mux, not with a catch-all route.** In `net/http` a method-less `/api/` route would turn every wrong method into not found.

## Gotchas (2026-12-05, BE1)

- **Do not use `websocket.Conn.CloseRead` (`coder/websocket` 1.8.15).** When the client sends a message, its reader closes the connection and then waits up to 15 seconds for itself to end, which also holds up shutdown.
- **A `coder/websocket` read or write context that expires drops the connection without a close code.** To send one, call `Close` from another goroutine.
- **`encoding/json/v2` decodes `null` as zero even over a preset value.** Presetting `choice` to -1 does not cover `{"choice": null}`; decode into a pointer.

## Decisions (2026-12-05, BE5, combat math)

- **Grown damage drops fractions, and does not compound.** 10 damage after one escalation step is 12, and after two it is 15. Health is a whole number, and the percent is of the base damage.
- **The damage reported for a question is the health actually taken.** A 20 damage blow on 5 remaining health reports 5, so damage numbers always match the health bars.
- **A question resolved after a fighter or their boss is out of health is refused (`boss.ErrOver`).** A deadline that passes just after the killing answer then changes nothing.

## Decisions (2026-12-05, admin panel)

- **The admin session is kept in `sessionStorage`, not `localStorage`.** The panel runs on a shared booth laptop; closing the tab should log out, and the token expires anyway.
- **Every settings tab loads the whole `Config` fresh and saves all of it.** `PUT /api/admin/config` replaces every setting, so a tab that kept an old copy would undo another tab's changes.
- **Settings are shown in seconds, minutes and hours, and stored in milliseconds.** `configFields.ts` lists every number setting with its unit and minimum, and a test fails if the contract gains a setting the form does not show.
- **The panel checks a question pool file before uploading it, with the rules of the Go model.** Staff see every broken rule at once, before a round trip; the server still checks.
- **The game state comes from `GET /api/display`.** The admin API has no endpoint for it, and the display snapshot already carries `game`.

## Gotchas (2026-12-05, admin panel)

- **FE1's mock does not serve admin endpoints, so the panel has its own.** Open `/admin?mock=1` and log in with `admin`; see `mockAdmin.ts`.
- **A new contract setting needs a line in `CONFIG_FIELDS`.** The test in `configFields.test.ts` lists what is missing.

## Decisions (2026-12-05, quiz engine)

- **The server never says which choice was right; `AnswerResult.correctChoice` is always null.** In a group fight everyone gets the same questions at their own pace, so a faster player could pass answers to a slower one standing next to them.
- **A round's questions follow from a random seed, the pool and the settings, and any question can be worked out on its own.** Fighters at different paces need no shared list, and a round with no time limit needs no end to the sequence.
- **All questions of a difficulty are asked before one comes back, then in a new order, never the same one twice in a row.** The hardest level lasts to the end of a round, so it has to repeat at some point.
- **A running round keeps the questions and settings it started with**, even if an admin replaces the pool.
- **An answer that arrives at or after the deadline is refused and the question counts as missed.** The contract gives no allowance for network delay. If real phones lose answers sent in the last moment (I1), an allowance has to be decided.
- **The quiz engine keeps no timers.** The caller passes in the time, so tests need no waiting and the round logic (BE6) decides when to look.

## Decisions (2026-12-05, BE7, flags and scoring)

- **Leaving during the join window costs nothing and starts no cooldown.** No fight has started yet.
- **A time equal to the holder's does not take the flag.** The winner has to be faster.
- **A flag's passive rate is counted from its capture, so a new holder starts at the full rate again.**
- **Passive points are the difference between two totals since the capture.** Fractions are carried over, so how often the server pays them makes no difference to what a flag earns.
- **A fight's capture points, penalty and cooldown come from the settings its round started with; a previous holder's unpaid passive points are paid at the current ones.** Running rounds keep their settings, but a held flag is not part of a round.

## Decisions (2026-12-05, I4: restart and reconnect, player app)

Written against the mock (`bbMock.restart()`, `bbMock.goOffline()`, tests in `frontend/src/store/gameStore.restart.test.ts`); the real backend is still to be tried (test plan below).

- **The first snapshot of every new socket replaces what the app holds, whatever its time.** The stale snapshot guard (`eventAt`) protects against an old HTTP snapshot overtaking socket messages. The first message of a connection cannot be overtaken, and after a restart the server's clock can be behind the fight events the app has already seen (it comes back on another machine, or the time was corrected). Without this the snapshot was thrown away and a battle screen for a round that no longer exists stayed up. The same snapshot discards the clock samples if the server's time is more than 2 s off them, so countdowns follow the new clock at once and not after 8 messages.
- **A fight that vanished leads to the profile (or the email prompt), not to an explanation.** With a restart that forgets rounds the server has nothing to say about them, so the app only shows what the snapshot says: no round, no question. If the server sends a `cancelled` result instead, the result screen shows it ("The round was stopped."; there is no `CancelReason` for a restart).
- **While the server is away the old screen stays.** Tapping an answer fails with a network error, the connection banner shows, and the question's timer runs down to 0 locally. When the snapshot arrives it wins over all of it. A tap that reaches the new server before the socket is back gets `round_not_found` and the app asks for a snapshot.
- **Missed questions while the phone is offline are not replayed.** The server keeps asking and counting misses; the phone sees only the snapshot that follows (health, stacks, the question that is open then). After a minute offline that is usually the result of a lost fight, which the snapshot's `lastResult` delivers.
- **Waking the page (`visibilitychange` to visible, `online`) reconnects at once and asks over HTTP.** It does not wait for a retry timer, and does not depend on the socket, so the fight's end shows even when the socket will not open yet. `watchWake` in `src/store/wake.ts` holds the wiring so it can be tested.
- **The server must keep players, tokens, scores and cooldowns across a restart, or every phone is signed out.** The app copes (the 401 or a 4401 close sends the player back to the welcome page and a re-registration under the same name works once the name is free), but at the event that would be a disaster. BE2 has to save before it acknowledges anything.

### For St1viG (BE2, BE6, C0)

- What does a restart do to running fights (`docs/API.md` "Not decided yet")? The app handles both. If they are cancelled, a `CancelReason` for it (say `restart`) would let the result screen say why; if they are forgotten, the player gets nothing, so a message on the first snapshot (or `lastResult`) would be kinder.
- Whichever it is, the player snapshot after a restart must carry the cancelled result in `lastResult`, as the sockets are down when it happens.
- Does `serverTime` keep rising across a restart? The app now copes if it does not, but a clock going back makes the countdown of a cooldown that was set before the restart jump.

## I4 test plan for real phones

To run once the real backend and I1 exist. Two or more phones on the venue wifi, the app opened from a QR code (not the mock), the server's log open. Note each result in `docs/HANDOFF.md`.

1. **Server restart, fight forgotten or cancelled.** Two phones in a running fight at different POIs, one in a forming round, one on the profile. Restart the server (`Ctrl+C`, start again). Expect: the "connection lost" banner within 25 s at worst, the banner gone and a settled screen within about 10 s of the server being back, with no spinner and no frozen question. The two fighters end on the result screen (if cancelled) or the profile (if forgotten); the forming one the same; the profile phone does not change. Check that score, flags, cooldowns and the username are the same as before.
2. **Same, with the server down for 30 s and then 2 minutes.** The phone should keep the old screen, then recover by itself, without reloading. The `offline` screen (the full-page one) must not appear on a phone that was already in the game.
3. **Restart in the middle of the answer.** Tap an answer at the moment the server is stopped. Expect an error under the question (or nothing), no crash, and the screen right again after the restart. Then tap an answer of the next fight: it must be a new round.
4. **Wifi off for 5 s mid-question** (airplane mode on and off). After it comes back: the connection banner goes, the health bar is lower by the question(s) that timed out, a new question is open with time left, the next answer works.
5. **Wifi off for 60 s mid-fight.** After it comes back: the result of the fight that ended meanwhile (most likely `died` with the penalty), shown once; the cooldown is on the profile; the score matches the server's. Do it once with a fight that the other phone wins meanwhile (`beaten`).
6. **Sleep.** Lock the phone for 1 minute during a fight (screen off), unlock. The app reconnects without a manual reload and shows the same as case 5. Repeat with the browser in the background (switch to another app) for 30 s.
7. **Slow wake.** On the same phone toggle wifi off, lock it, turn wifi on while locked, unlock after 20 s. Expect the right screen within a few seconds of unlocking.
8. **Wipe while a phone is in a fight and while another is asleep.** The awake phone goes to the welcome page; the sleeping one does too when it wakes, and neither shows an old result or a battle screen. Re-registering under the same name works.
9. **Clock.** If the server machine's clock can be set (or the server runs on another machine than usual), compare the join countdown and a cooldown countdown on a phone with a wrong clock (set it 5 minutes off) before and after a restart. They must count down to the server's time, not the phone's.
10. **Reload.** Reload the page (pull to refresh) in a running fight: it must come back into the same fight, with the open question, in under 2 s.

What to write down for each: what the phone showed, how long until it settled, any error text, and the server log lines around it.

## Decisions (2026-12-05, E1, hosting and backups)

- **Caddy serves the frontend, the Go server only the API.** Static files come from a volume that a one-shot container fills, so the backend image needs no Node and a frontend change is a rebuild of one small job. The Go server then never needs a static file handler.
- **A fourth compose service, `backup`, behind a profile.** The task named three services, but something has to run `backup.sh` every few minutes. The profile keeps the stack startable without it; `.env.example` sets `COMPOSE_PROFILES=backup` so nobody forgets it.
- **Backups use sqlite3's online `.backup` and an integrity check before a copy is kept.** A plain `cp` of a WAL database can be torn, and a failed copy must not push a good one out of the last K. The backup runs as the same user (10001) as the backend, so it never creates a `-shm` file the backend cannot open.
- **Question pools live in the data volume, seeded from the image without overwriting.** The admin panel replaces pools, so they cannot sit in the image; the entrypoint adds only the pools that are missing, and skips names that start with `_`.
- **Behind a tunnel Caddy serves plain HTTP (`DOMAIN=:80`).** The tunnel does the HTTPS, and a certificate cannot be ordered for a tunnel's name.
- **Rate limits per IP do not work at the venue.** Many phones share one Wi-Fi address, and behind a tunnel the server sees one address for everybody. BE1 and BE11 should limit per token or username as well; see "What the backend has to honour" in `docs/DEPLOY.md`.
- **A tunnel's address is the QR codes' address.** `PUBLIC_URL` goes into every code, so a quick tunnel (new address on each start) cannot be used for printed codes. Fix `PUBLIC_URL` before printing the booth's code.

## Decisions (2026-12-05, E3: demo material)

- **The demo says up front that the player app runs on a mock server.** The Go server serves `/health` only, and a judge who finds that out alone would doubt everything else. `docs/DEMO.md` has a "Known gaps" table for it.
- **Every number in `docs/DEMO.md` is measured and names the commit.** Counts quoted from memory or from an agent's report drift within minutes on a repo with this many committers. Go tests are listed as counted, not run, when no Go toolchain is there to run them.
- **Commits per author mix people and agents.** An agent commits under the git name of whoever started it, so the demo does not claim a human/agent split; `docs/AIR_LOG.md` is the record of agent work.

## Gotchas (2026-12-05, E3)

- **Measure in a clean worktree of `origin/main`, not in the main checkout.** Another task's uncommitted test file raised the frontend count from 353 to 356 (at the time of `8906c89`) in the main checkout.
- **The boss id of IntelliJ IDEA is `intellij-idea`, but the mock and `frontend/src/lib/bosses.ts` still say `intellij`.** The sprite fix (`38021a0`) renamed only the sprite folder, and its test compares only sprites with the contract. The QA agents did not catch it either: a test comparing the mock's boss ids with `backend/data/questions/README.md` would.
- **Two sessions that append to the end of the same shared note file leave stash conflict markers behind** (`<<<<<<< Updated upstream`). Check `git grep -n '^<<<<<<<'` after a `git stash pop`, before committing.


## Decisions and gotchas (2026-12-05, FE-E2E)

- **The browser tests are named `*.e2e.ts`, not `*.spec.ts` or `*.test.ts`.** Vitest picks up the last two by default, and this way `vite.config.ts` needed no `test.exclude`. `playwright.config.ts` has `testMatch: '*.e2e.ts'`.
- **The mock lives in the page, so each test has its own mock and the tests can run in parallel.** There is no shared server state to reset. The cost: a page reload forgets the rounds (the player stays signed in through local storage), which the `x-*` tests use.
- **The mock's join window and bots are set from the link (`?mockJoinMs`, `?mockBots=0`) and not from an environment variable,** so one test can still run the real 15 s window while the others use 3 s. The window has a floor of 1 s.
- **Gotcha: the `x-*` scan codes are refusals only for a registered player.** An unregistered one is told `go_to_booth` first (`scanOutcome` in the mock), although `src/api/mock/README.md` says "whatever the state". The tests register first.
- **Gotcha: `x-fighting` shows nothing special.** `pickScreen` never shows `already_fighting` as a scan screen (a player in a round sees the round), so for a player in no round the scan lands on the home page. That state cannot happen against the real server.
- **Gotcha: "Add my email" on the profile is not reachable in the mock.** The profile shows the form itself while `needsEmail` is true (first fight done, no email), and `needsEmail` only goes false once an email is saved, which replaces the form with "Saved". Harmless, but the button is dead until the server can clear `needsEmail` another way.
- **Gotcha: four tests failed once in 93 runs on 2 workers (the long, time-bound ones: the 15 s window, a won fight, the dropped connection, the pause),** and never again in about 250 more runs, so the cause was not found; machine load is the guess. The expect timeout is 15 s, and CI retries a failed test once.

## Performance and accessibility of the player app (2026-12-05, FE-PERF)

How it was measured: headless Chrome, a 360x740 touch phone, Slow 4G (150 ms round trip, 1.6 Mbit/s down, 750 kbit/s up) and a 4x CPU slowdown, a cold cache, the mock server (`?mock=1`), and the median of 3 runs of each build, run alternately. Lighthouse 12 (mobile, its simulated Slow 4G and 4x CPU) covers the welcome screen; it cannot reach the fight by itself, because a reload loses the mock's round, so the fight is measured by playing a first visit in the throttled page and taking a Lighthouse snapshot of the fight screen. The scripts are in `docs/perf/` (`README.md` explains how to run them). Before is `d7fe23b` (the start of this task); after is the commits `bcfc0ff` to `ce30543`.

### Size of the first download (gzip, `vite build`)

| | Start of the audit (`d7fe23b`) | `main` before this task (`7637a10`) | `main` now | If `main.tsx` loads the DA pages lazily (not applied) |
|---|---|---|---|---|
| Script every phone downloads | 91.9 kB | 114.9 kB | 105.9 kB | **82.6 kB** |
| Stylesheet every phone downloads | 2.7 kB | 4.5 kB | 4.0 kB | |
| Left out of it, fetched when needed | | | fight 2.6 kB + 0.8 kB CSS, result 1.5, profile 1.7, particles 1.4, mock server 7.8 | tablet 3.9, QR code 4.0, display 6.6, admin 10.6 |

The jump between the first two columns is not from this task: the tablet, display and admin pages (DA1 to DA3, with their own mock data and a QR library) were merged and `src/main.tsx` imports all three statically, so every player's phone downloads the admin panel. `main.tsx` is held by those tasks, so it was left alone. The patch, tried and measured here with a throwaway edit, is: in `main.tsx` replace the three static imports with `lazy(() => import('./features/admin/index.ts').then((m) => ({ default: m.AdminPage })))` (same for `display` and `tablet`) and wrap each page in `<Suspense>`. That takes 23 kB gzipped (22 %) out of the first download.

### In the browser (Slow 4G, 4x CPU, cold cache, median of 3)

| | Before | After |
|---|---|---|
| First paint (FCP), real | 992 ms (988 to 1004) | **436 ms** (416 to 440) |
| Registration form usable | 1268 ms | 1299 ms (no change; ranges 1254 to 1288 and 1183 to 1332) |
| Sprites of both fighters drawn after the fight screen shows | 147 ms | **8 ms** |
| First question visible after the fight screen shows | 4 ms | 6 ms (it comes with the screen; the wait is the 15 s join window, now spent fetching) |
| Layout shift (CLS) over a first visit | 0.099 (0.042 to 0.112) | **0.009** (0.002 to 0.013) |
| Requests, first visit up to the first question | 16 | 25 (the fight's files are fetched early) |
| Bytes, first visit up to the first question | 176 kB | 184 kB |
| Main thread busy while a question is open | 4.1 % (4.0 to 4.5) | 3.6 % (3.5 to 8.8; one run was disturbed): no measurable change |
| JS heap | 3.9 MB | 4.1 MB |
| Lighthouse, welcome screen: performance / accessibility / best practices | 98 / 100 / 100 | 98 / 100 / 100 |
| Lighthouse, welcome screen: SEO | 82 | 91 (meta description added; the rest is `robots.txt`, see below) |
| Lighthouse, welcome screen: FCP / LCP / TBT / CLS (simulated) | 1.80 s / 1.80 s / 0 / 0 | 1.80 s / 1.80 s / 0 / 0 |
| Lighthouse, welcome screen: requests / transfer | 7 / 146.6 kB | 7 / 143.2 kB (53 kB of it fonts) |
| Lighthouse, fight screen: accessibility / best practices | 100 / 100 | 100 / 100 |

What the first screen loads: one script, one stylesheet, and only the Latin subsets of the two fonts (12.3 kB and 40.7 kB; the Latin Extended and Cyrillic files are not requested, `unicode-range` works). A fight needs two sheets' frame data (about 1 kB each) and pictures (the player's 10 kB, the boss' 12 to 15 kB), `effects.json` (0.8 kB) and four particle SVGs (1.6 kB in all).

The registration form time was measured on the build before the mock moved out of the script (see below); that only affects `?mock=1`, which now fetches 7.8 kB more before its first answer.

### Decisions

- **The fight, result, email and profile are lazy chunks; welcome, registration, scan results and the join countdown stay in the first download.** Those are the screens a QR scan reaches first. `src/lib/screenChunks.ts` holds the one loader per chunk, and a test (`src/pages/lazyScreens.test.ts`) fails if any file outside a lazy feature imports it statically, because Vite then only warns and quietly puts the screen back into the first download.
- **The fight's files are fetched while the player types a name or waits in the join countdown** (`features/battle/preload.ts`): the screen's code, the boss and player sheets with their pictures, the particle textures. Registration leads straight into a fight, so it warms the booth's boss; the join screen warms the round's boss and the player's own colour. The result and profile chunks are fetched once the fight is on. Everything is started once, and a failed download is tried again on the next ask. Not warmed: a player who reloads in the middle of a fight fetches the screen and its sheets then (about 25 kB, roughly 0.3 to 0.5 s on this profile; an estimate, not measured).
- **A screen that fails to load, or crashes, shows a reload button, not a blank page** (`ScreenBoundary`). The venue's wifi drops, and a deploy during the event leaves old chunk names behind. Reloading restores the player from the token, so it is the one recovery offered.
- **While a chunk downloads, focus waits for it** (`focusKey`): the placeholder counts as a screen of its own, so focus moves to the real heading when it arrives, not to a placeholder that disappears.
- **The page paints a loading line from the HTML before the script runs, and it uses a system font on purpose.** With the app's font the line made the browser fetch 53 kB of fonts at once, alongside the script, and the registration form came 190 ms later (measured, 3 runs each). With a system font the first paint is 436 ms, the form is as fast as before, and the fonts are asked for when the app draws.
- **No font preload.** For the same reason: it would share the first seconds' bandwidth with the script. Revisit it if the script gets smaller than the fonts.
- **The question and the "Next question" filler share a slot of a typical question's height** (304 px, 272 px on a short phone). The question is gone between answers, and the filler was a fifth of its height, so the rivals and the leave button jumped about 250 px at every question and a tap on "Leave fight" could land on something else.
- **The slot is a polite live region.** Nothing announced a new question to a screen reader before, only the answer feedback. The filler is hidden from it, so only the question is read.
- **The mock server loads only when `?mock=1` or `VITE_MOCK` asks for it** (`api/lazyBackend.ts`): 7.8 kB gzipped less for every real player. `api/index.ts` no longer re-exports `createMockBackend` (a static re-export would pull it back); tests import it from `api/mock/server.ts`, and a test fails if an app file imports the mock statically. `window.bbMock` is set once the mock has loaded, a moment after the first screen.
- **A text input's border is the theme's border lightened by 20 % of the text colour** (`color-mix` in `lib/app-ui.css`), because the theme's own border is 2.5:1 against a panel and WCAG 1.4.11 asks 3:1 for the edge of an input. It follows the theme when the theme changes. The theme itself was not touched (see the list for St1viG).
- **`src/lib/contrast.test.ts` reads `theme.css` and fails when a restyle drops a pair the app relies on under WCAG AA:** every text colour on the three grounds (4.5:1, the lowest today is danger on a panel at 6.2:1), the dark text on each fill, the 80 % answer letters, the fills against the grounds (3:1) and the border on the dark track (3:1).

### Checked and fine

- Every control of every screen has an accessible name and is reachable by keyboard in a sensible order, with a visible focus indicator and no keyboard trap: welcome, registration (with its error), join, fight, the leave confirmation, result, email (with its error) and profile were walked with Tab in a real browser (`docs/perf/kbd.mjs`). Focus goes to the heading of each new screen and back to the field with the error. The only small control is the 24 px checkbox, inside a label that is 44 px tall.
- Lighthouse accessibility is 100 on the welcome and fight screens. Colours: every text pair is at least 6.2:1 (details in the contrast test).
- Fonts use `font-display: swap`; each swap moves layout by about 0.0004, which is nothing.

### Found and fixed

- **The answer feedback ("Correct! Boss -10") faded to 60 % opacity and stayed there:** green was 4.2:1 and red 3.3:1. It now stays opaque.
- **The answer the player tapped was dimmed to half while waiting (text at 2:1).** It stays at full strength; the other answers dim.
- **`intellij-idea`, the contract's id, had no display name** and showed and read as "Intellij-idea". It is "IntelliJ IDEA" now (`intellij` is kept, as the old id).
- **The fight screen redrew its bars, sprites and rivals ten times a second** because the timer's clock lived in the screen. It lives in the question card now. No measurable change on this device in the mock, but the work is gone.

### For St1viG (theme, art, deployment)

- `--bb-color-border` (`#5a6075`) is 2.5:1 on a panel and 2.9:1 on the page background, under the 3:1 for the edge of a control. `#696f82` is 3.1:1 on a panel and 3.6:1 on the background, and keeps the look. Panel edges and the secondary button's edge are decoration or carry a text label, so only inputs needed it (worked around in the app).
- `HealthBar`: the meter's accessible name is its visible label, the boss name or the username, so a screen reader says "CLion, 130" and not "health". A separate `meterLabel` prop (visible "CLion", spoken "CLion health") would fix that; it is in `src/components/ui/`, which is not ours to change.
- The heaviest thing on the first screen is `jetbrains-mono-latin.woff2` (40.7 kB, a variable font for weights 100 to 800). A subset to the weights and characters the game uses would be smaller; how much was not measured.
- `deploy/Caddyfile` already compresses (`encode zstd gzip`) and sends `Cache-Control: public, max-age=3600` for everything under `/assets/`, with `index.html` never cached. That is safe, and one thing could be better: the files Vite builds have a hash in their names (`/assets/index-<hash>.js`, `battle-<hash>.js`, and so on) and never change, so they could be `max-age=31536000, immutable` (a `path_regexp` on the hash), and a repeat visit would not even ask for them. The sprites, fonts and particles keep fixed names, so the hour is right for them. The split also means a phone that opened the app before a deploy may ask for a chunk that is gone; the reload button on `ScreenBoundary` is the recovery.
- Lighthouse's SEO failure left over is `robots.txt` being "invalid": the preview's fallback to `index.html` answers `/robots.txt` with HTML. It does not matter for a game opened from a QR code; a real `robots.txt` removes it.

### For Mihailo Mitrovic (`src/main.tsx`)

- The three pages are imported statically, so they are in every phone's first download: see the first table, and the patch under it. It is yours to apply, or tell dejooo23 to once DA1 to DA3 are done.

### Not done, and why

- One `h1` per screen: scan, join, result and the fight start with an `h2` (the panel's heading). Focus goes to that heading, which says more than a generic title would; adding a hidden `h1` first would change what a screen reader hears at every screen change. Worth a try with a real screen reader.
- Moving focus to the question card when a new question arrives: the tapped button is disabled, so focus falls to the page and the next Tab goes to the first answer, which works. The live region reads the question. Only a real screen reader can say whether more is wanted.
- Real phones, and the real backend: nothing here was measured on either (I1).

## Decisions (2026-12-05, I3-DA: display on a big screen)

- **The display always fits one screen and never scrolls.** Nobody scrolls a TV. Panels cut what does not fit, the fight takes the left column, map and feed the middle, the leaderboard the right.
- **Display sizes follow the screen width (`html.bb-display-page` sets the root font size).** One layout then works on 720p, 1080p and 4K; kit icons and the boss sprite are scaled with it, since they are sized in pixels.
- **Numbers on the display and the tablet use JetBrains Mono, not Pixelify Sans.** In the pixel font a 2 reads as an 8 and a 5 as an S, which turned "355" into "888" on the leaderboard.
- **The display is a kiosk: it keeps the screen awake, hides the cursor after 3 seconds and goes full screen on a click.** It runs all day on a screen nobody touches.
- **"Fights now" counts the running rounds the display follows, not `stats.activeRounds`.** Stats arrive only with snapshots, so the number lagged behind the live view.

## Gotchas (2026-12-05, I3-DA)

- **For St1viG: the kit's health bar numbers use the pixel font** (`src/assets/ui/bars/health-bar.css`), where 5 reads as S. The display and tablet override it; the player app may want the same.
- **BE1's hub (#12) fits the display as written:** a `display` hello with `token: null` is accepted, pings come every 10 s, and a display never gets 4401. Until BE12 lands, the display snapshot fails with close code 1011 and the display keeps reconnecting. Checked by reading the code; Go was not installed to run it.
- **Headless Chrome is enough to look at a screen:** `"Google Chrome" --headless=new --window-size=1920,1080 --virtual-time-budget=20000 --screenshot=out.png "http://localhost:5173/display?mock=1"` lets the simulation run 20 seconds before the picture.

## Decisions (2026-12-05, BE3: players)

- **Registration is open at any time, also before the game starts and during a pause.** People can sign up while the booth is being set up; the first scan then says why no fight starts.
- **Emails are not verified.** Verification would need a mail service and new endpoints, for little gain at a one day event. A player can send the email again to correct it.
- **A cancelled fight counts as the first fight, after which the email is asked for.** The player app already works that way.
- **Usernames are counted in code points, compared ignoring case, and may not hold invisible characters.** They are shown on the venue display, where a line break or a direction mark would garble it. This also refuses emoji joined by a zero width joiner. Names that differ only in how Unicode composes an accent count as different.
- **The booth code is checked before the username.** Without the code, nobody can find out which names are taken.
- **A player whose first fight cannot be joined is removed again.** Their token would be lost with the failed answer, and the name with it.
- **`player.Registry` holds no scores.** They live in `game.Ledger`; two copies would drift.

## Decisions (2026-12-05, I2-DA: admin panel before BE8 and BE11)

- **The admin panel has a browser test, `frontend/e2e/admin.e2e.ts`, next to the player app's.** Unit tests render the panels only before their data loads; clicking through found two bugs they could not.
- **Form labels are tied to their control by id when the control is a select.** A label wrapping a select takes the options into its name, so a screen reader heard "Kind Spot with a boss Our booth".
- **Saving prizes reloads the standings at once.** They otherwise waited for their 30 second refresh, so a saved prize seemed to have no winner.

## Gotchas (2026-12-05, I2-DA)

- **For St1viG (BE11, BE12): the admin Game tab reads the game state from `GET /api/display`**, because the admin API has no game endpoint. Until BE12 serves it, the Game tab shows "this is not available yet" even when BE11 is done.
- **BE1's admin routes on `main` match the frontend client** (all 17 paths and methods, Bearer token); they answer `internal` "this is not available yet" until BE11.
- **Run `npx playwright install chromium` once** before `npm run e2e`; without it every test fails with "Executable doesn't exist".

## Decisions (2026-12-05, BE6, round lifecycle)

- **Of two kills with the same fight time, the one the server handles first wins** (decided by St1viG). It ends the round at once, so nobody waits to see whether a second kill comes.
- **A server restart forgets forming and running rounds** (decided by St1viG): no points change, no cooldown starts and there is no result. Nothing about open rounds has to be saved, and the contract needs no new `CancelReason`.
- **A player who leaves during the join window is taken out of the round.** Their place is free and they may scan again. A round everyone left ends as `no_survivors` with no fighters. Leaving or being cancelled then is not in the fight history, as nobody fought.
- **Every call applies what has fallen due before anything else.** A late timer cannot let a kill beat a question that had already run out.
- **Answering during the join window is `question_closed`,** as in the player app's mock, which answers one of its questions to St1viG.
- **A cancelled running fight is in the history with outcome `cancelled`.** Whether it counts as the first fight for `needsEmail` stays open.

## Decisions (2026-12-05, BE9: QR codes and tablets)

- **The booth's code is fixed and printed** (decided by St1viG). A new player is never rushed while typing a username. A photo of the print also works from anywhere, so someone could register and fight the booth's boss remotely, as often as the cooldown allows.
- **Codes are signed with the `QR_SECRET` environment variable** (decided by St1viG), so that the printed code survives restarts, redeploys and a new database. The deployment refuses to start without it, and the server refuses one shorter than 16 characters, since a printed code would let someone try short secrets at leisure.
- **A code is `<poi>.<slot>.<signature>`, with a 128 bit HMAC.** The slot counts periods of `rounds.qrRefreshMs`; changing the period expires the codes on show at once. The booth's code has the word `booth` for its slot.
- **Pairing codes are 6 characters without look-alikes, work once and last 10 minutes,** as the admin panel's mock already showed them. Case, spaces and dashes are ignored when typing one.
- **BE9 also builds the tablet snapshot** (decided by St1viG), which no task owned.
- **A tablet gets no code where a scan could lead nowhere,** except at the booth, where new players register at any time.

## Decisions (2026-12-05, BE8, game clock)

- **The flag reset counts a full interval again after a resume or "reset map"** (decided by St1viG), so a freshly cleared map is not cleared again minutes later. Starting the game, reopening it and changing the interval count anew too.
- **Flags earn nothing for the time the server was down** (decided by St1viG). A crash or a night switched off pays nobody.
- **Resuming during a time of peace ends it early** (decided by St1viG). Nothing scheduled applies before the skipped one was to end; what is scheduled beyond that, added or lengthened later, still does. The end skipped to is saved (`GameRecord.PeaceSkippedUntil`).
- **The game ends at its scheduled end only, and can be reopened** (decided by St1viG). To end it by hand, an admin sets the end to now. Moving the end later or removing it runs the game again with scores and flags kept, so a mistyped end loses nothing.
- **A pause by hand lasts until an admin resumes,** even past a time of peace. Windows that touch are one time of peace.
- **Passive points are paid every 10 seconds** while the game runs, and up to the instant it stops.
- **After a restart, a flag reset that fell due happens once.** A time of peace that began and ended entirely while the server was down has no effect, as nothing says when the server stopped; after a long stop the flag reset is due anyway.

## Gotchas (2026-12-05, BE8)

- **Something that is due only while its instant is still ahead must be handled before anything else at that instant.** The start of the fight cutoff was skipped when it fell on the same instant as a passive payment.

## Decisions (2026-12-05, BE10, leaderboard and prizes)

These settle "Not decided yet" in `docs/API.md` for the code in `game/leaderboard.go`. They are proposals of the agent that built it and are not reviewed yet; the contract fits any of them.

- **Ties in the standings of a place:** equal held time goes to the player who reached the place first, then to the lower username. Reached first means the first observation at which the player held the place, not the latest.
- **A player wins one prize only.** Places are settled from the highest, and the winner is the first of the standings who has not won yet. So someone who is the longest at places 1 and 2 gets the first prize, and the second goes to the next player in the standings of place 2. The standings still show them first, so the admin sees why `winnerIds` differs from the top of the list. `winnerIds` has at most one id; it is a list so that a rule with shared prizes would not change the contract.
- **Leaderboard time does not count during a pause, a time of peace, before the start or after the end.** The reason is fairness: nobody can gain or lose a place while fights are impossible, and passive points are not paid then either.
- **Equal scores share a place,** as `Profile.Rank` does: one more than the number of players with more points. Two players on place 1 both hold it, and nobody holds place 2.
- **A player on 0 points holds no place.** Everyone starts on 0, so without this every registered player would share first place until the first capture, and whoever registered earliest would collect time at the top for doing nothing. A player who comes back to exactly 0 stops collecting time too, which is rare.
- **Time is counted from observation to observation,** with the places and the running state seen at the first of the two. A restart does not add the downtime, and a place time is only as exact as how often `Observe` is called.
- **Players are removed from the standings when they are removed from the registry,** though their time is kept in the records.
- **Prizes ignore emails.** A winner without an email still wins; `Standing.email` is null and the admin has to find them at the booth. The question of what happens to the points of a player who never gives an email stays open.
- **The records save no "reached at" time,** because `model.PlaceTime` has none. `Records()` writes them by place and then by who reached it first, and `Restore` reads that order back, so the tie-break survives a restart.
- **`activeRounds` counts running rounds only,** not those still forming, as the display's "fights now" does. `Stats` counts finished fights from the history, so a running fight shows up when it ends.

## Decisions and gotchas (2026-12-05, BE11a, venue and settings)

- **The default booth is capturable.** `docs/features/flags-and-scoring.md` leaves open whether the booth also has a flag. A fresh server gets a booth `booth` ("JetBrains booth", kind booth, capturable, at 0.5, 0.85) with the twin dragons (IntelliJ IDEA), or the first boss that has a pool if they have none, so that registration and a first fight work at once. The admin can turn `capturable` off. It is added when there are no saved POIs; a venue the admin emptied is seeded again after a restart.
- **No lock is held across a call to the rounds.** `game.Rounds` calls `Venue.POI` while it holds its own lock, so `Put` and `Delete` ask `Busy` (which takes the rounds' lock) without the venue's read lock, and only one write runs at a time (`writeMu`). The cost is a small gap between the busy check and the change, in which a round can start; that round keeps the POI it was handed. It cannot be closed without the rounds calling into the venue.
- **A POI keeps the boss name it had when it was saved.** `Venue.POI` is on the hot path of every scan and answer, and `quiz.Library.Pool` copies a whole pool, so the name is read once, at `Put` and at restore. After a pool is replaced the lead (or BE11) calls `Venue.SyncBosses()` to read the names again; a POI whose pool is gone shows no boss (scans get `unavailable`) but keeps its `bossId`, so the admin sees what to fix and the next save loses nothing.
- **`Settings.Set` checks bounds on top of `model.Config.Validate`,** which only checks that values are positive and ordered: join window 1 s to 5 min, question time 1 s to 2 min, cooldown at most 24 h, fight cutoff at most 1 h, flag reset 10 s to 24 h, QR refresh 1 s to 1 h, escalation step 1 s to 1 h, health and damage at most 100 000, growth at most 1000 %, at most 10 crit tiers, points at most 1 000 000, at most 100 peace windows of at most 7 days, dates before 2100, at most 20 prizes on places up to 100. The message lists every wrong setting, separated by `; `, each starting with its JSON path. The 10 s lower bound of the flag reset keeps testing at a venue possible.
- **Nil lists and maps become `[]` and `{}`** in `Set` and `NewSettings`, because the contract sends them so and the admin panel does not tell `null` from empty.
- **Listeners and hooks run in the order of the changes and must not call a write method** of what they hang on (they would wait for themselves). They may read it. Listeners get their own copy of the settings.
- **Ids:** POI ids are lower case letters, digits and single hyphens, at most 40 characters (no dot: a QR code is `<poi>.<slot>.<signature>`). Names are trimmed and at most 60 characters.

## Decisions (2026-12-05, BE2, persistence)

Code in `backend/internal/store/`. The first two settle "Not decided yet" items for the store; the contract needs no change.

- **Rounds are not saved, and a restart forgets them.** This follows the rule St1viG set in BE6 and `docs/API.md`: nobody in a forming or running round gains or loses points, no cooldown starts, and the next snapshot has no round. `model.State` has no round, so the store cannot save one. Players get no `lastResult` and there is no `CancelReason` for a restart: `cancelled` with `pause`, `flag_reset`, `map_reset`, `game_end` or `wipe` would each be a lie, and a new reason would change the contract for a case the player app already copes with (I4-FE, `bbMock.restart()`). If the team later wants the screen to say why, the cheapest change is a `restart` value of `CancelReason` and a `lastResult` written at the first start, but that needs a saved fight and is not worth it before the event.
- **Passive points are not paid for the time the server was down.** Confirms BE8. The store keeps `FlagRecord.PassivePaidUntil` as it was; `Clock` moves it to the time of the start, so downtime pays nothing and a flag is not paid twice. Nothing in the store counts time.
- **A save replaces the whole state in one transaction.** The records are small (a few hundred players, some thousand fights), and one `DELETE` and insert per table cannot leave a half-updated state. A crash before the commit leaves the previous state, which SQLite's journal guarantees and `TestCrashAfterAnyStepLeavesThePreviousState` checks after every table. The cost grows with the fight history, which stays well below a megabyte at the event; if it ever matters, saving only changed tables would be the next step.
- **Records are real tables, not one JSON blob,** so that `sqlite3` can answer questions at the event (who holds what, which player has which email) and the backup is useful by itself. Only the settings (`Config`) and each pool's questions are JSON. Order is kept in a `pos` column: the order of `Players`, `Feed` and `PlaceTimes` carries meaning (the leaderboard's tie-break, the newest-first feed).
- **Slices saved empty load as `nil`;** the settings keep their empty maps and lists exactly, since the admin panel sends them as `{}` and `[]`. An empty database loads as the zero `State`, not as an error, which is how a new game starts: the caller then builds the default settings.
- **Token hashes are stored as they are** (BLOB, as the registry and `qr.Tablets` give them), and a plain token never reaches the store. Errors and logs never carry a state record, so no email gets in them; the Saver logs only the error.
- **A newer database is refused.** The schema version is `PRAGMA user_version`; `Open` runs the migrations it has not seen, each in a transaction with the version bump, and stops with a clear error if the file is from a newer server, so an old binary cannot damage a database it does not understand. To change the schema, append a function to `migrations` in `store.go` and never edit an old one.
- **WAL with one connection.** `Open` uses `journal_mode(WAL)`, `synchronous(FULL)` and a 10 s busy timeout, as `docs/DEPLOY.md` asks, so `backup.sh`'s `sqlite3 .backup` does not block a save. One pooled connection means a save and a load take turns, and an in-memory database (tests) is one database.
- **`Backup(ctx, path)` writes with `VACUUM INTO` to `path.tmp` and renames,** so the target is never half a file and an existing backup is replaced. It works while the game runs. On Windows an open database file cannot be replaced; on the Linux server it can.
- **Saving is debounced, so up to one delay of changes is lost if the process is killed.** `Saver` saves at most once per delay (suggested 1 s) and once more on `Close`, so a normal stop (`SIGTERM`) loses nothing. For what must not be lost even in a crash, the caller can call `Saver.Flush(ctx)` after the change: a registration is the one that matters, as the token exists only on the phone and a lost player is signed out (the 401 path, with the name free again). Scoring is fine to lose a second of.
- **`go test -race` could not run here** (the only C compiler on the machine is a 32-bit one), so the concurrency tests run without the race detector. They check for torn states and run `Saver` from 8 goroutines; run them with `-race` where CGO works (CI on Linux).

## Decisions (2026-12-05, BE11, admin API)

- **The admin token is a random string that lives in memory for 12 hours, and a restart logs everyone out.** Only its SHA-256 is kept, like the player and tablet tokens, so the token is not read back from memory. 12 hours covers a day of the event with one login; the panel logs in again on `unauthorized`. Saving sessions would only help the one restart per event, and the password is at hand. At most 64 sessions are kept; the oldest goes first, so a client that logs in again and again cannot fill memory.
- **The password is compared as `subtle.ConstantTimeCompare` of the two SHA-256 hashes.** Hashing first makes the comparison take the same time whatever the lengths. A wrong guess answers `wrong_password` and is not logged, and neither is the password or a token (a test checks the log).
- **Login attempts are limited to 10 a minute for each client address, with `newRateLimiter`.** Successful logins do not count, as for pairing. Order of checks: a body that is not valid is `bad_request` and costs no attempt; no `ADMIN_PASSWORD` is `admin_disabled` before any attempt is counted; then the limit, then the password. Without a password no token exists, so every other admin route answers `unauthorized` and not `admin_disabled`; only the login says why.
- **`PUT /api/admin/config` calls `Clock.SettingsChanged()` itself, after `Settings.Set`.** The clock's schedule and flag reset interval do not follow the settings otherwise. The lead must not also subscribe it to the settings, or it runs twice (harmless, but it pays passive points once more at the old rates, which is only an extra step). Settings changed in any other way, such as at startup, need the call from whoever changes them.
- **A wipe runs in this order: `Clock.Wipe()`, `Players.Wipe()`, `Board.Wipe()`, `hub.RevokePlayers()`, then the saver.** The clock cancels fights first, while their players are still known, so their results can be sent. The player connections are closed last, so no phone reconnects to a half-wiped game with a token that still works. Tablets stay connected: a wipe leaves pairings alone.
- **Deleting a POI also closes its tablet's connection** (`hub.RevokeTablet`), since `Venue.Delete` unpairs it.
- **A pool replaced through the API is kept in the library and saved with the rest of the state, not written to `backend/data/questions/`.** `model.State.Pools` and the store already save every pool, `docs/API.md` says nothing about files, and a write from the API would need a second source of truth and a way to avoid half-written files. The files are the seed of a fresh database (`quiz.LoadPools`); once the database has pools, the server should build the library from those and not from the files (see `docs/HANDOFF.md`).
- **`PUT /api/admin/pools/{bossId}` takes bodies up to 2 MiB and may add a pool for a new boss.** The shipped pools are 50 to 90 questions. The contract only says that the path's `bossId` must match, which is `invalid_pool` if not. A malformed body (not JSON of the type, unknown fields) is `bad_request`, as on every endpoint; the pool's own rules are `invalid_pool`, from the library. Deleting a pool is not in the contract.
- **A pool replace, POI change or setting change tells the saver, but a pairing code does not.** Pending codes are only in memory and last 10 minutes.
- **`PUT /api/admin/pois/{id}` answers 200 whether it created or replaced.** The contract has one answer type and no `201`.

## Decisions (2026-12-05, BE12 display API)

- **The server features the running round with the most fighters still in (fighting or waiting), then the oldest by `startsAt`, then `createdAt`, then id; with no running round, the forming round by the same order; else null.** It is the rule the display already used, so `featuredRoundId` and the display's own fallback agree and nothing flickers when the server starts setting it. A full fight is the most fun to watch. It is stateless: it is worked out again for each snapshot, so it can switch when fighters die, and it holds between snapshots because the display keeps what it was told. A sticky choice (keep the fight until it ends) would need state and was left out. The API contract fits either answer, so this is only a proposal.
- **`GET /api/display` and the WebSocket snapshot are public and build the same `DisplaySnapshot`.** A token sent to the endpoint is ignored, not refused. The snapshot has the top 20 players (`DisplayLeaderboardSize`; the display shows 10) and the latest 30 feed events (`DisplayFeedLimit`, the display's own limit). A part that is not wired (game, rounds, venue or leaderboard) answers `internal`, never `unauthorized`; a missing feed is an empty feed. Arrays are never `null`.
- **The display never gets an email or a token.** The snapshot is made of `Game`, `POI`, `Round`, `RoundQuestion`, `LeaderboardEntry`, `Stats` and `FeedEvent`, none of which has such a field, and a test with a player who has an email and a token hash checks the JSON.
- **The feed is a wrapper around the hub, not a hook in the rounds.** `Feed.Wrap(hub)` returns a `ClockPublisher` that passes every call on first and then writes events from what it saw: a `flag.captured` POI with a holder (flag_captured), a `game.updated` whose status changed (game_started, game_paused, a scheduled pause reads "A time of peace has begun", game_resumed also for a reopened game, game_ended), a `game.reset` (flags_reset for a flag reset and for "reset map"; a wipe empties the feed; a resume says nothing because its `game.updated` already did), a round that is now running (round_started, once per round) and a `fight.result` of a player who died or left a running fight (player_died, player_left). Nobody leaving during the join window is announced. Nothing in `round*.go` or `clock*.go` changed. The feed sends each event to the displays through the same hub, after the message it comes from.
- **Registration is the one event the game does not announce,** so `Feed.PlayerRegistered(username)` is for whoever registers players to call (`player_registered`, "Ana joined the game"). `Feed.Add` takes any event.
- **Ids are `e1`, `e2`, ...; they keep counting after a restart and after a wipe,** so the display's duplicate check by id (`displayState.ts`) never drops a new event. A restored feed continues after the highest saved number. The ring holds 100 events (`FeedDeps.Size`); `Records()` gives them oldest first for `model.State.Feed`, and `NewFeed(deps, state.Feed)` takes them back.
- **A won fight that takes no flag (too slow, no flag) and cancelled or beaten fights are not events.** Only changes of the map and the game are news; the leaderboard shows the rest.

## Gotchas (2026-12-05, BE12 display API)

- **The feed's lookups run before its lock, and the hub is called under it.** The publisher methods run while `Rounds` holds its lock, so the feed may read `Venue` and `Names` there (the rounds do the same) but must not call `Rounds` or the `Clock`. Its own lock is taken after theirs and the hub's after its own, and nobody calls back, so no cycle.
- **`Reset` records its event before it passes the reset on,** so the snapshot the hub builds after `game.reset` already has it. Other messages are passed on first, so the display sees `flag.captured` and then its feed event.
- **A restart forgets which rounds had started,** so a player who leaves a round that began before the restart is not announced; rounds are forgotten at a restart anyway.
- **`go test -race` could not run here** (no 64-bit C compiler); the feed and the display tests ran without it. Please run `go test -race ./internal/game ./internal/api` where CGO works.

## Wiring the server (2026-12-05, BE-WIRE)

- **The question pools of the saved game win, the files fill in.** At startup the library is built from the files in `QUESTIONS_DIR`, and each pool in the saved state replaces the one of its boss. A new boss file added later is picked up, a pool the admin replaced is not undone by a restart. A missing folder is an error only while the database has no pools.
- **Saved settings that are invalid stop the server** instead of falling back to the defaults, since the next save would overwrite what the admin had set. An empty `Config` in the state means a new game.
- **What calls `Saver.Changed`:** a `savingPublisher` around the hub (the result of a fight, everything sent to all clients, a reset, a refresh of a display or a player), the feed, `Settings.SetChanged`, `Venue.SetChanged`, `AdminDeps.Changed`, and a tick every few seconds while the game runs (the time held at a place). Questions, answers and a round's players save nothing by themselves, so a fight is not a write per answer. Registration and tablet pairing also `Flush`: a lost player is signed out.
- **The leaderboard is told the scores by one goroutine,** on a 5 s timer and when the publisher signals (a fight result, anything sent to all, a reset), never from the publisher itself, which may not call the clock.
- **`PlayerViews` and `player.Game` live in `cmd/server/adapters.go`:** nobody else owned them. Both collect under `Rounds.WithLedger` and read the rest after it.
- **The snapshot of the saved game is not one moment:** the ledger is read in one piece, then the clock record, the fights and the players. A save between a fight's settlement and its history entry could differ by one fight; the next save, one delay later, repairs it, and the loss is bounded by the same delay as a crash.
- **Graceful shutdown order, as BE2 asks:** HTTP server and WebSockets, then the goroutines and the clock, then `Saver.Close` (the last save), then the database. `go test -race` could not run here (no 64-bit C compiler).
- **Checked by killing the process:** a game with a captured flag came back after the server was killed without a clean shutdown (Windows has no SIGTERM to send from the shell), with the player's token, score, flag, email, the feed and the config. The graceful path is the one `wired_test.go` takes.

## I1-E2E: browser tests against the real server (2026-12-05)

- **Layout:** `frontend/e2e-real/`. `global-setup.ts` builds the server once; `stack.ts` starts a server and a Vite per test file, so files run side by side; `api.ts` is the admin and tablet helper over HTTP; `fight.ts` plays a fight. The server never says which choice is right (`correctChoice` is null), so the tests read the right answers from `GET /api/admin/pools/{boss}` and match by prompt and code.
- **Vite 8 refuses a second dev server for one project** ("another Vite dev process"); the stack passes `--bypass-lock`.
- **A tablet's link is read with the tablet's own token** (taken from the paired page's local storage), because pairing a POI again revokes the first tablet. The QR drawn by the tablet page is compared with the SVG path built from the link the server holds.
- **Reading the phone screen has to be one `page.evaluate`:** asking for the question, then its text, in separate calls races the screen change and waits on a vanished element.
- **Admin sessions do not survive a restart** (in memory by design): the test helper logs in again on a 401.
- **Saves are waited for by the database file's modification time**, since the server logs nothing on a save.
- **Behaviour that matches the contract and was checked:** a restart forgets running rounds and the phone settles on the profile with no cooldown; the display keeps an ended fight on screen 8 s; the booth is capturable and registration fights it.

## FE8: game feel (2026-12-05)

- **The particle kit was already used.** FE5 and FE6 already fired `hit`, `crit`, `stack`, `damage`, `death` and `capture` (in the middle of the arena), and the screens already used the shared `HealthBar`; FE8 only moved the bursts onto the boss and the player. Reduced motion, the cap of 400 particles, one canvas per screen, and the loop that stops when nothing is left were already in `components/particles/player.ts`. A hidden tab is covered by the browser stopping `requestAnimationFrame`; FE8 also drops bursts while `document.hidden`, so none pile up.
- **Lazy loading:** the particle code and textures are in the battle chunk and load with the fight (the build shows them there, not in the main bundle). The sound code (about 3 kB) is in the main bundle because the join screen ticks.
- **Sound is made, not shipped:** no audio files, so no download and no licence question. The audio context is made inside the first tap, key or click (every later one also tries to wake it, because a phone may suspend it), nothing plays before that, and without `AudioContext` the button is not shown. Volume is low on purpose (`MASTER_VOLUME` 0.18). Sound is not tied to reduced motion: it is a separate choice, on by default, with a button on the join, battle and result screens.
- **Death:** the fight ends the moment the player dies, so the `death` burst, sound and vibration play on the result screen, not on the battle screen.
- **Vibration** is skipped with reduced motion, and where `navigator.vibrate` is missing (iOS Safari).
- **Not checked by eye or ear:** the app was only built, type checked, linted, tested and served; the look of the bursts and the sound were not seen or heard.

## POLISH-1: small fixes from the browser tests (2026-12-05)

- **Capture in the feed:** the message is now "Ana captured the CLion flag at Library": the boss as before, so the e2e checks that look for "Ada captured the CLion flag" still match, and the spot after it. When the POI has no boss, or its name is the boss's, there is no "at". Nothing parses the message: the display shows `event.message` as text.
- **Expired code:** the one text in `api/errors.ts` ("changed while you were typing") stays for the register screen, which has its own hint under it. A scan at a spot (`pages/ScanEntry.tsx`) now uses `describeScanError` in `features/scan/describeScan.ts`: "The QR code changed before the game could read it. The code on the tablet refreshes every few seconds: scan it again." It keeps the words "QR code changed" that the real-server test looks for.
- **Later on the email prompt:** kept as `bb.emailSkipped`, which holds the id of the player who skipped, not a yes/no. A new player (another id, or the key cleared by sign-out) is asked again; the profile page still asks, as it only looks at `needsEmail`. It lives in the store (`emailSkippedFor`, action `skipEmail`), not in `App.tsx`, so it is saved with the token.
- **Lost network:** `socket.ts` was not touched. The browser's `offline` event now sets the connection to `reconnecting` at once (banner "Connection lost"), without closing the socket: if it was a false alarm, the first message of the still-open socket sets it back to `open`. The `online` event, on a visible page, makes a new connection and asks the server for a snapshot (before, it only woke the old socket, which stays if it had heard from the server in the last 12 s, so a dead one could remain). A hidden page is left to `visibilitychange`. Where the phone loses the network without the browser saying so (a weak signal, a captive portal), the 25 s ping silence still decides.

## Decisions (2026-12-05, TEST-MODE)

- **Test mode runs in the browser, on the mock** (St1viG chose this over a switch in the Go server): it needs only `npm run dev` and cannot touch a real game. Its rules are the mock's simplified copy, so it is no tool for balancing (I5).
- **It exists on the dev server only,** because it reads `backend/data/questions/`, which holds the answers. `main.tsx` imports it only under `import.meta.env.DEV`, and `src/api/lazyBackend.test.ts` fails if anything else imports it statically, which would bring the mock and the pools into a player's download.
- **What it removes** is waiting and signing up: a ready player, a menu in place of QR codes, a 3 s join window, no bots, no cooldown, no holder block, no email prompt. Death and leaving still cost points. Nothing is saved: a reload starts over. The choice is kept per tab, in session storage, and the normal app's token is never touched.
- **The mock called IntelliJ IDEA `intellij`,** so its boss had no sprite sheet. It is `intellij-idea` now, as in the contract, the sprites and the pools.

## Decisions (2026-12-05, SCANNER: the in-app scanner)

- **No manual code entry** (decided by St1viG), although the design mockup has the button: a code is a long signed string and a spot's changes every few seconds, so nobody could type it.
- **Decoding is done by `jsqr` on every phone.** The browser's `BarcodeDetector` is missing on iPhones, and one path is less to test. It is about 50 kB compressed, in the scanner's own chunk.
- **Only the code is taken from a scanned link, and the host is not checked.** The scanned address is never opened: the code goes to the app's own server, which checks its signature. A tunnel or a second host name keeps working.
- **The scanner is its own path, `/scanner`,** and a found code goes to `/scan?code=...`, so everything after the scan is the same as with the phone's camera app. A fight or its result takes the screen over the scanner; a refused scan does not.
- **The camera needs HTTPS** (or `localhost`). On a phone that opens the dev server by IP address over HTTP the page only says the camera cannot be opened.
- **The mockup's second font, Silkscreen, was left out:** it styles one hint line, and the app ships two families on purpose (`tests/assets/fonts.test.ts`). The hint uses Pixelify Sans. The page keeps the mockup's own colours, apart from the app's theme.

## UI-FIGHT: the fight screen after the design mockup (2026-12-05)

The mockup (a 540 x 960 artboard with the "Storm Wizard") shows a few things the game does not have. What was done instead:

- **Hearts:** the mockup has 3 lives, the game has 100 health. Five hearts, each a fifth, emptied a pixel column at a time (St1viG chose this).
- **"Question 3 of 5":** a round has no fixed length, so only "Question 3".
- **Right and wrong colouring of the answers, and a "Next" button:** the server opens the next question as soon as one is answered, with its timer running, and never says which choice was right. The tapped answer turns gold while it is on its way; how it went is the line at the bottom, where "Next" was.
- **Answer font:** the mockup uses Pixelify Sans, in which `println!` reads as `printIn!` and `<vec>` as `<veo>`. Answers and code use JetBrains Mono; titles and prompts stay in the pixel font.
- **Not in the mockup:** the leave and sound buttons sit at the bottom right, the leave warning rises from the bottom, and rivals of a group fight are chips over the top of the boss area. The player's own sprite is gone (St1viG chose this); the player sheets stay in `public/assets/sprites/` but the app no longer loads them.
- **Silkscreen is shipped after all.** The scanner left it out for one hint line; the fight screen uses it for every small label. The scanner was not changed.
- **The screen keeps its own colours** (in `battle.css`), not the theme's: they belong to the dark cave.
- **Art:** the wizard GIF has 24 frames and a sheet takes 16 at most, so every second frame is packed (12 at 6 fps, about the same speed). The packer now lets an animation without art borrow the first 4 idle frames, or a hit would turn the wizard into the placeholder cloud on the phone and on the venue display. On the phone a hit also flashes and shakes the boss in CSS.
- **Weight:** the WebStorm sheet is now about 1.2 MB and the cave GIF 217 KB. Both are fetched during the join countdown; on weak venue Wi-Fi, measure this.
- **Gotcha: `npm run e2e` uses the fixed port 5198 and, locally, reuses a server that is already there.** Two worktrees testing at once share one, so a run may test the other branch's code, then fail with `ERR_CONNECTION_REFUSED` when its owner finishes. If another session may be testing, run with your own port.

## Decisions (2026-12-05, TITLE-MENU)

- **The title menu is the home screen (`/`) for everyone** (St1viG). It replaced the welcome page, and a registered player no longer lands on the profile after a fight: the profile is at `/profile`, behind a button that the menu shows to registered players only (not in the mockup). Saving an email on the prompt after the first fight goes to the profile, which confirms it; "Later" goes to the menu.
- **START opens a placeholder map** (`features/menu/MapScreen.tsx`); St1viG makes the real page later. How to play and Leaderboard are simple screens. The leaderboard asks `GET /api/display` every 10 s through a new store action, `leaderboard()`, and keeps nothing in the state.
- **The sign reads "DUNGEON MASTER"** as in the mockup, not "BoothBait" (St1viG).
- **The picture and the sign's text share one 9:16 box** that covers the menu, so the text stays on the sign at any size. What does not fit is cut mostly from the bottom. Below 30rem of height (a phone held sideways) the page scrolls.
- **Container height units need a box with a definite size.** A `container-type: size` box that only got its height by flex stretching counted as 0 for `cqh`, which pushed the sign off the screen. `.title-menu__frame` is pinned with `inset: 0` for that reason, and `e2e/menu.e2e.ts` checks that the sign is on screen and the picture covers the menu.
- **With "reduce motion" on, a still first frame** (`title-still.png`) replaces the animated GIF (270x480, 272 kB). Its cost on a slow network was not measured.
- **Silkscreen is served from our own files**, not from Google Fonts as in the mockup, like the other fonts. It is a third family, for the menu's small print only (the scanner had left it out; its hint still uses Pixelify Sans).
- **The scanner's button is on the map screen** since the welcome page is gone. START still opens the map.

## Printed spot codes (STATIC-QR)

- **Fixed spot codes are an opt-in server setting, `STATIC_QR`** (St1viG), off by default, because a photo of a fixed code starts a fight from anywhere.
- **A long `rounds.qrRefreshMs` is not enough:** it is capped at 1 hour, and a code lives for two periods at most.
- **An environment variable, not an admin setting**, so the contract, the generated types and the admin panel did not change. `docs/API.md` (held by C0) does not name the variable yet.

## IntelliJ IDEA sprites (2026-12-06)

- **The 48 frame attacks are packed as every third frame at 8 fps,** so they last 2 seconds instead of 4. A sheet holds at most 16 frames a row (4096 px wide), and the next answer would cut a 4 second attack off anyway. The full 48 frame sheets are not in the repo.
- **The PNG library's default settings are bad for sprite sheets.** `encodePng` now writes without a row filter and with the full deflate search: the IntelliJ sheet went from 3.8 MB to 0.65 MB with the same pixels. The packer compares pixels, so sheets that did not change keep their old bytes; deleting WebStorm's `sheet.png` and rebuilding would shrink it from 1.2 MB to about 0.2 MB.

## Decisions (2026-12-06, MAP-HERE: the phone map)

- **The app does not track the phone; it marks the POI whose code was last scanned.** Indoor GPS is off by tens of metres, and counting steps in a browser drifts and stops when the screen locks. A scan is the one moment the position is certain, and the wording says "you were here". Any answered scan counts, a refused one too.
- **Finding a POI rests on a written hint.** St1viG chose a text hint over a photo, which would have needed uploads and storage.
- **The venue picture is a committed file, `frontend/public/assets/maps/venue.png`, 16:10.** St1viG chose it over uploading from the admin panel, so changing it during the event means deploying the frontend again.
- **POIs and pins are never part of the picture.** Image generators move or invent things, so the app draws every pin from `mapX` and `mapY`.
- **The phone reads the POIs from the public `GET /api/display`.** No new endpoint; it asks again every 10 s while the map is looked at.
- **Without a floor plan the plan is a walked sketch turned into art, then spots placed on the finished picture.** No path editor or walk recording is needed.

## Gotchas (2026-12-06, MAP-HERE)

- **Playwright's click `position` is measured from inside the border,** so a test of the placement map uses `clientWidth`, not the bounding box.

## CLion sprites (2026-12-06)

- **The lion's frames are committed already fitted to 256 px.** The export is 1280 x 1152, about 21 MB for the frames used; the sheet only needs 256. The originals are not in the repo. After the smooth shrink each pixel was snapped back to the nearest color of its source frame: the same look, and the sheet is 1.6 MB instead of 4.0 MB. Do the same for other large pixel art, or the packer's smooth shrink will bloat it.
- **The whole export frame is kept, not cropped,** because the scream and the stomp's shockwave reach its edges. The lion stands about 10% smaller than the IntelliJ dragons.
- **Stomp (34 frames) and scream (40) are thinned to 16 evenly spread frames at 8 fps,** keeping the first and last, which are the rest pose.

## Flag captured page (2026-12-06)

- **The mockup's score breakdown (correct answers, speed bonus, lives kept) is not in the game.** St1viG chose to show what the server sends: spot, fight time, the time that was beaten, score, cooldown and points won.
- **"To the hub" opens the map** (St1viG). The email prompt of the first fight still comes first, and saving an email there opens the profile instead.
- **In test mode the map path shows the test menu,** which is where the next fight is picked there.
- **The result screen imports the fight's sprite player** (`Sprite.tsx`, `sprites.ts`). Both screens load late, and `lazyScreens.test.ts` allows just that.

## Merging the notes files (2026-12-06)

- **`.gitattributes` merges the append-only logs by keeping both sides** (`merge=union`), because every branch appends to them and each merged pull request made the other open ones conflict. It works when git merges locally: if GitHub still calls a pull request conflicting, merge `origin/main` into the branch and push. Read the result when both sides edited the same line, as union keeps both versions. It can also drop the blank line between two added sections.

## The updated fight mockup (UI-FIGHT-2)

The second export of the design (St1viG) changes the layout and shows both drawn bosses. Its art was already in the repo: the cave, every second frame of the Storm Wizard and all 16 dragon frames match the export pixel for pixel.

- **The boss's name is written on its health bar,** and the "WebStorm dungeon" line is gone. Where the boss has a character name, the product name no longer shows on the screen; screen readers still hear it in the meter's label.
- **The timer moved out of the question card** into the row of the hearts. Between questions the empty bar stays, so nothing in the row moves.
- **Kept from the first version, against the mockup:** five hearts for 100 HP (not three lives), "Q3" without a total (the server sends none), no "Next" button, and the answers in JetBrains Mono (the pixel font makes `println` read as `printIn`).
- **A long question makes the boss smaller** and moves the hearts row down, since the boss takes the height that is left over.
- **At 320 px wide the answers use less padding and smaller type,** so "TypeError" no longer breaks in the middle.

## Decisions (2026-12-06, MAP-ARROW: the compass arrow)

- **The arrow is a straight line from the last scanned POI, and says so.** It ignores walls and floors, and gets less true as the player walks away.
- **The compass starts only on a tap,** because iPhones, and some other browsers, ask for permission and only from a tap. Refused or silent compasses leave the arrow pointing as the map is drawn.
- **The map's heading is a committed file, `public/assets/maps/venue.json` (`topHeading`),** beside the picture it belongs to, so the contract did not change. Without it players get no compass button.
- **`/map?calibrate` shows the compass reading,** so the person setting up the venue can find `topHeading` with the same kind of reading the arrow uses.

## Gotchas (2026-12-06, MAP-ARROW)

- **Only `webkitCompassHeading` (iPhones) or an event with `absolute: true` knows north;** a relative `alpha` starts wherever the phone pointed.
- **The headless test phone reports a screen turned by 90 degrees and refuses the compass.** `e2e/map.e2e.ts` sets both.
- **A browser test that leaves a fight must pass the result and the email prompt** before it opens another page. The first version of the map test did not and passed only by timing.

## Defeat page (DEFEAT-PAGE)

- **Designed without a mockup** (St1viG chose that over exporting one): the shape of the "Flag captured" page in red, with the boss that won as the picture. Only a death gets it; leaving, being beaten by another player and a cancelled fight keep the plain panel.
- **Both pages share `OutcomePage.tsx` and `outcome.css`.** What is their own is in `captured.css` and `defeated.css`.
- **The buttons are "Leaderboard" and "To the hub"** like after a capture, so a browser test that goes on from a death lands on the map, not on the title menu.
- **The boss attacks again every 3.5 s,** taking turns with `special` where it has one. A boss without attack art borrows idle frames, so the Storm Wizard barely moves differently.

## UI-FIGHT-3: the boss was small on phones (2026-12-06)

- **Cause:** the boss takes the height the rest leaves over, and the row with the sound and leave buttons, which the mockup does not have, took 60 px of it. At 375 x 667 the boss was 298 px wide; the mockup's proportion is about 357.
- **Fix:** that row is gone (the buttons are icons in the bottom corners of the boss area, the last answer's line is between them), and the square frame may be 15% taller than the room, since the idle art leaves at least 10% empty above and below. The hearts row is drawn over it, because some attacks reach the bottom of the frame.
- **Then a bit bigger than the mockup** (St1viG asked): the boss area reaches the screen's edges and the frame may be 12% wider than it and 28% taller. The idle figures stay on screen, since the drawn bosses leave at least 8% empty on each side; an attack that fills the frame is cut off at the sides.
- **Still smaller** on very short windows and while a long code question is open.

## Decisions (2026-12-06, DOOR-OPENING: the doors of the title menu)

- **The picture is the design's own 48 frames as a lossless animated WebP** (`title.webp`, 197 kB), not its 1 MB frame sheet. It replaces `title.gif`: that GIF is pixel for pixel these frames with the closed doors (frame 0 of `title-door.png`) drawn in.
- **GIF was tried and dropped:** the optimised GIFs from ImageMagick and ffmpeg changed pixels, and the unoptimised one was 2.5 MB.
- **Only the doors are driven by code** (`features/menu/doorEntry.ts`, 16 frames a second, sped up from the mockup's 12 so START reaches the Hub in about 2.7 s rather than 4.4 s); the zoom and the fades are CSS. The background keeps its own loop.
- **The whole way takes about 3.6 s on every press of START** and cannot be skipped, as in the mockup. With reduced motion START goes straight to the map. "To the hub" after a fight does not pass the doors.
- **The export's `Hub.dc.html` was not built:** the request was the door animation, and the doors lead to the existing map.

## Decisions (2026-12-06, HUB: the screen behind the doors)

- **The Hub stands in front of the venue map** (St1viG): the doors and "To the hub" lead to `/hub`, and its "Dungeons" button opens `/map`, which keeps the hints and the compass. The map, the leaderboard and the profile have "Back to the hub", and the scanner's back arrow returns there.
- **The drawn map is the demo's own** (`hub.webp`, 1200 x 896 so it stays about 220 KB; the picture is smooth art, so it is drawn without `pixelated`). Each boss has a fixed room (`features/hub/hubMap.ts`); the admin's map positions are for the venue picture and are not used here.
- **Every fight starts with a scan,** so the mockup's "Steal" button, which went straight into a fight, is "Scan to steal" or "Scan to claim" and opens the scanner. A spot on cooldown shows the time left instead.
- **"Camp" and "All ranks" both open the leaderboard,** as the export links them; the export has no Camp page. The player card opens the profile. The title menu is reached through "Dungeons" or the phone's back button, since the Hub has no button for it.
- **The Hub reads the public display snapshot every 10 s** (store action `venue()`), so it needed no new endpoint. "LIVE n players" counts registered players, not who is online, and the news line cannot say that a flag was taken from you: the feed names only who captured it.
- **The chosen boss is drawn from its fight sheet,** so new art shows up by itself, but the Hub then downloads that sheet (up to 1.6 MB for CLion). The code splitting test lets `features/hub/` import the sprite player.
- **Numbers are in JetBrains Mono** (see the display's finding: a 2 reads as an 8 in Pixelify Sans). Names stay in the pixel font as in the mockup, where the C of "CLion" looks much like an O.

## RustRover shelved (2026-12-06)

- **RustRover is out of the playable game, and may come back** (St1viG). Its pool moved to `backend/data/questions/shelved/`, which neither the server nor test mode reads, and no mock spot has it as its boss. To bring it back, move the file up one folder and give a spot the boss. The contract, the question README and its sprite folder still list it, because an art test compares them.
- **The mock spot is still called "Rust corner"** and now has the IntelliJ IDEA boss: `e2e/map.e2e.ts` names it, and `frontend/e2e/` was held by another task. Rename both together.

## Wizard, cobra and dragon death sprites (2026-12-06)

- **The wizard's hurt and death were exported only as 512 px GIFs.** They are the 256 px art exactly doubled, so every second pixel was taken.
- **Long animations are thinned to at most 16 frames,** keeping the hits and flashes. The wizard's idle in the repo already was every second frame of the 24 frame export.
- **The cobra's frames are committed fitted to 256 px and snapped to their source palette,** like the lion's.
- **Not packed: the screen effects.** The wizard's attack expects a screen flash, shake and dimming (see its atlas), and the cobra's bite and spit come with full screen overlays (fangs and cracks, venom goo). They need work in the fight screen.
## Decisions (2026-12-06, BARE-CODES: prints without a web address)

- **A fixed code may be printed on its own, without a link** (St1viG), because the prints had to be made before the game had an address. The server already ignores the address: a code is signed over the POI id and slot only. Only the scanner's reading changed.
- **Only `booth` and `static` codes are read bare.** A rotating code is shown on a screen, which can hold the whole link.
- **A camera app cannot open such a print,** so a separate QR code of the app's address is the way in, and players without a working camera on the page cannot use the stones.

## Decisions (2026-12-06, REGISTER-QR: registration apart from the booth boss)

- **Players register from their own QR code, `<address>/register`, with a name, an email and consent** (St1viG). No fight starts; the booth is a boss like any other spot. This gives up that a new player has been at our booth: anyone with the link can register from anywhere. Fights still need a spot's code.
- **The server still takes a booth code at registration** and then behaves as before, so the load test and the Go tests did not have to change their flow. The player app never sends one.
- **The prompt for an email after the first fight stays** for players who have none.
- **`TestPlayersAnsweringAtOnce` in `internal/game` failed twice and then passed** on 2026-12-06, in code this task did not touch.

## The save queue (SAVER-PILEUP)

- **Why `TestSmallCrowdThroughTheWiredServer` failed now and then in CI** (three times in a day): the saver armed its next timer as soon as a timed save started, so a save slower than the delay had a new one queued behind it every delay, each waiting for the save lock. In the dump of a failed run 488 goroutines waited in `Saver.flush`. The game keeps changing (the leaderboard watcher notes a change every 50 ms in the test), so each of them then saved the whole state in turn, back to back: the test's last save waited 55 s behind them, and the goroutines of the connections were not gone in 10 s. A private repository's runner has 2 cores, and with the race detector a save takes longer than the test's 20 ms delay; with `GOMAXPROCS=2` the failure repeats on a laptop, with 8 cores it never showed.
- **The fix is in `Saver.fire`:** its timer stays set until its save is over, so a change made meanwhile waits for the next one, which is timed from the end of the save. Saves can no longer line up.
- **In production (delay 1 s) it needs a save slower than a second,** which a state this size should not need. If it ever happened, registrations and tablet pairings, which wait for a save, would have stood behind the queue.
- **Left alone: the flood of 1500 settings saves in the load test is slow on 2 cores** (16 to 77 s, 6 s on 8), with or without the fix: every one of them sends a snapshot to every display, tablet and phone, in a process that also holds the load tool. It does not fail the test, but it is most of its run time and the likeliest next cause of a flake. `backend/cmd/server/load_test.go` belongs to I6, so the size of the flood is for its owner to lower.
## Screen effects of the attacks (2026-12-06)

- **Effects are a table in `features/battle/effects.ts`, counted in packed attack frames.** A re-cut attack needs the table updated; its test reads the shipped sheets.
- **The cobra's overlays are rows of its own sheet** (`bitefx`, `spitfx`), so they load with the boss. They cover the screen without being squashed, so a tall phone loses their sides.
- **The spit covers part of the question for about a second.** Taps pass through it.
- **Not used:** the effects listed for the wizard's death (deaths show only on the venue display, which has no screen effects), and its last frame as a victory backdrop.

## The wood redesign (2026-12-06, WOOD)

- **The wood kit is CSS classes, not components** (`frontend/src/assets/ui/wood.css`, textures in `public/assets/ui/wood/`). The textures are drawn for the 540 px artboard and scale with `--wood-u`, one artboard pixel; each piece moves its texture with `background-position` so two pieces side by side differ, as in the mockups.
- **Numbers stay in JetBrains Mono** on the wood screens too (`.wood-num`): the restyle had put them back in Pixelify Sans, where the Hub's "1/5" read as "1/8". Jacquard 24's figures hang below the line, so the Flex card draws its numbers in JetBrains Mono as well; the mockups' Jacquard ranks and Camp tiles stay.
- **Design buttons with nothing behind them were left out or changed:** "Enter code manually" (a code ends in a 22 character signature, and a tablet's code changes every few seconds) became a tip about the phone's own camera app; the "+5" passive income popups (no data stream for them); the fight's "Next" button (questions follow on their own); "Correct answers", "Speed bonus" and "Lives kept" on Flag captured (the store keeps no per-fight answer count, and the scoring has no bonuses). Longest hold, passive income and time in the dungeons were left out of the stats.
- **Kept against the mockups:** five hearts, not three (the health model); the fight's sound and leave buttons, as small planks (leaving costs points by the rules); only the tapped answer turns right or wrong, since the server never says which answer was right; the venue map with its hints and compass, behind each row of the Dungeons; the email part of the profile, in the Camp's Stats tab.
- **Player stats are counted in the ledger beside the score**, not taken from the fight history: the history knows neither flag resets (so no lost flags) nor answers. They are kept and cleared at the same moments as the score, and saved in a `stats` column of `players` (schema version 3); an older save loads with empty stats.
- **"A flag stolen from you" on the Hub** compares the Hub's polls, because a feed event does not name the previous holder. It only notices thefts while the Hub is open.
- **A boss counts as fought when a round with the player starts running against it**, so a round cancelled in its join window does not reveal it; one cancelled mid-fight does.
- **`E2E_PORT`** sets the port of the mock browser tests, so two checkouts can run them at once without one testing the other's dev server. Vite also refuses a second dev server in the same checkout: stop your own before running Playwright.
## Speech bubbles (2026-12-06)

- **The boss speaks at four moments:** the greeting while the first question is open, each wrong or missed answer, each miss that leaves the player on their last heart (20% of health or less), and a right answer that takes the boss under 30% or 10% of its health. Not at every hit, which would be too much talk.
- **The pick of a line comes from a hash of the answer** (`pickIndex` in `lib/bosses.ts`, shared with the hit reactions), so a line does not change when the screen redraws.
- **The style follows the mood:** speech bubble for the greeting and taunts, cloud for the threat to the player, spiky shout for the boss's cry.
- **A bubble is the smallest of the art's sizes that holds the line.** Every line of the pools was checked to fit on a 390 px phone; the test caps a line at 80 characters. A longer line needs a size larger than the screen has room for.
- **Bubbles are hidden from screen readers and take no tap.** They only decorate; the question stays the one thing read out.
- **Not done:** the venue display, sound, and a line for when the player nearly runs out of time.

## The browser tests' time limit in CI (2026-12-06)

- **The `e2e` job had 5 minutes, and the 74 browser tests take 4.5 on their own.** With `npm ci` and the Playwright install, the job passed every test of #54 and was still cancelled at 5:01. The limit is now 10 minutes. The tests run on one worker; more workers would be the next step if they grow again.

## JetBrains logos as stamps and engravings (2026-12-06, JB-LOGOS)

- **The tiles are drawn in code, not shipped as images.** `components/logo/glyphs.ts` builds each one as a single SVG path from 5 x 7 pixel letters (3 x 5 for the company name): a frame, a solid square and the initials and the bar cut out of it, as on JetBrains' own tiles. One colour, so the surface decides how it looks: `logo--stamp` is red-brown ink with `mix-blend-mode: multiply`, a turn and a worn mask (SVG noise in a data URI, no file); `logo--engraved` is a dark groove with a light lip. The tiles are our own simplified drawings, not JetBrains' gradient artwork; the team may use the branding (see the boss art note above).
- **Unmet bosses get no logo.** A tile names the product, so it would give away a sealed boss. The fight, the results, the Dungeons rows of bosses met and the Camp's mounts of bosses met show it; the Hub card and the sealed rows do not.
- **A groove does not show on dark.** On the Camp's dark mounts the engraving vanished, so there it is inlaid in gold instead (`.camp-trophy__logo`). A plate with a long name ("IntelliJ IDEA") has no room for a logo.
- **Not done:** the Flex card (a canvas, so it would need the path drawn on it), and the small company tile on the title chip is too small to read its letters; it reads as a mark.

## Boss icons (2026-12-06)

- **An icon is cut from the first `idle` frame, not drawn separately,** so it follows the art when a frame changes: `npm run build` in `art/` makes `icon.png` (the head) and `icon-dark.png` (the silhouette) next to each boss's sheet. The box to cut for each boss is in `art/icons.config.mjs`.
- **The silhouette is black with a one pixel violet edge,** the look the sealed bosses already have on the Hub (`#c39bff`), with hard edges and no holes, so a face shows no features. The edge is baked in so the silhouette still shows on a dark background.
- **Bits of what stands next to a head are dropped** (clouds and bolts around the wizard, sparks between the dragons): any piece smaller than 10% of the biggest is cleared. The wizard's bust also ends in a curve (`round`), because a straight cut through the shoulders looked like a box.
- **CLion and IntelliJ IDEA are wide heads in a square icon:** three lion heads side by side and two dragons facing each other, so the head fills the width and about half the height. A single centre head for CLion would be larger; say if that is wanted.
- **Not wired into a screen:** the Hub, Dungeons and Trophy shelf still draw the whole sprite or a cut of it. `bossIconUrl(bossId, dark)` in `lib/bosses.ts` gives the URL. RustRover has no icon until it has art.

## Parchment empty on iPhone (2026-12-06)

- **On Safari the parchment panels showed only their torn rim, and the text inside was cut away.** The paper's mask (`paper-mask.png`, a nine-slice) had no `fill`, and WebKit paints the middle slice of a mask border only with it. The desktop tests run in Chromium, which fills it anyway, so nothing caught it. Both mask declarations in `wood.css` now say `14 fill`. Checked in Playwright's WebKit (`npx playwright install webkit`) and in Chromium.

## Recorded sounds (2026-12-06)

- **The seven sounds now play CC0 clips, with the made ones as the fallback.** The clips come from the `combat-sounds` release of moritzbrantner/asset-tooling (35 clips, Kenney packs; its recipe needs Git LFS, bun and FFmpeg, so the app copies 12 finished WAVs from the release tar instead). They sit in `frontend/public/assets/audio/sfx/` (about 520 kB), with the sources in `CREDITS.md` next to them. This replaces "Sound is made, not shipped" above.
- **Mapping:** boss hit = `combat.hit` (three variants, one at random), crit = `combat.counterUsed`, correct = `ui.confirm`, wrong = `combat.hurt` (three variants), death = `combat.defeat`, victory = `encounter.clear`, tick = `ui.click`. The set's other cues (swing, blocked, arrows, gold, doors) have no event in a quiz fight; `encounter.start` (a 1.5 s horn) plays when the battle screen opens for a round (a new `start` sound; once per round id, so a remount mid-fight stays quiet).
- **Loading:** the clips are fetched and decoded the first time a tap wakes the audio context, not at page load. Until a clip is decoded, or if its fetch fails, `playSound` makes the old oscillator sound, so a sound is never missing. WAV, not OGG or MP3, because it needs no encoder and every browser decodes it; the cost is size.
- **Loudness:** every clip peaks at -3 dBFS, so `tick` and `correct` are halved (the set's own -6 dB for UI cues); the rest go through the same `MASTER_VOLUME`.
- **Not heard:** only built, linted and tested (the test checks every listed clip exists and is credited). Nobody has listened to the clips in the app; the set itself says the defeat and clear jingles were picked by pitch, not by ear.


## Twin dragons speak in turn (2026-12-06)

- **A line can name its speaker.** In `frontend/src/lib/taunts.ts` a line is a string or `{ text, side }`; `fire()` is the left (orange) dragon and `storm()` the right (purple) one, matching the boss icon. The bubble stands on that side with its tail pointing in at the boss. Lines without a side keep the old random side, so the other bosses are unchanged.
- **Lines alternate fire, storm, fire, storm in each pool,** so both dragons speak at every moment.
- **The speaker follows the attack.** At a wrong or missed answer (the lines `miss` and `playerLow`) `BattleScreen` passes the side of the attack that plays (`attackSide`: `attack` is the fire dragon on the left, `special` the laser dragon on the right) and `lineFor` keeps only that dragon's lines. The greeting and the cry at low boss health have no attack, so either dragon may speak. A boss with no lines from that side gets any line.

## Decisions (2026-12-06, STONE-CODES: the four printed stones)

- **The four stone codes are written into the backend** (`internal/qr/stones.go`), and `Codes.POI` accepts them before it checks any signature (St1viG). The stones were printed with a `QR_SECRET` that is not in the repo or on the machine, so the signatures could not be recomputed. The cost is the one `STATIC_QR` already has: a photo of a stone starts that fight from anywhere. The signed codes still work as before; `spot-5` and the booth are untouched.
- **Mapping:** `spot-1` Twin Dragons (`intellij-idea`), `spot-2` Storm Wizard (`webstorm`), `spot-3` CLion, `spot-4` PyCharm. The code names the POI, not the boss, so an admin who gives `spot-1` another boss changes what the stone opens.
- **A new server seeds those four spots** (`venue.NewWithStones`, used by the server only; `venue.New` still starts with the booth alone, which the venue tests rely on). A server that already has saved POIs is left as it is: create `spot-1` to `spot-4` in the admin panel, with those bosses. A stone whose POI is missing, or has become the booth, is refused as an invalid code.

- **The server pushes no display snapshot when a player registers.** It refreshes the displays when a fight ends and on clock events, so a newcomer's line on the leaderboard waited for the next fight. The booth screen (`features/booth/BoothPage.tsx`) fetches `GET /api/display` itself on a `player_registered` feed event; `/display` does not yet. A push from the backend on registration would fix both.

## Motion rules (2026-12-06, `motion.css`)

- **Entrances use `translate`, `scale` and `opacity`, never `transform`.** The map pins, stamps and centred backdrops already carry a `transform`, and an animation of `transform` would replace it for the length of the animation.
- **A screen's root only fades.** The camp, the result and the battle have a `position: fixed` backdrop inside; a moved or scaled root becomes its containing block and the backdrop would jump while it animates.
- **Selectors are inside `:where()`**, so a piece with an animation of its own (title menu, hub, scanner, battle) keeps it. Everything is inside `prefers-reduced-motion: no-preference`.
- **`CountUp` shows only the final number to screen readers**, and the plain number once it has settled, so tests and text searches see `+120`, not the steps.
## Sound fixes after a first listen (2026-12-06)

- **The round-start horn was swapped for a door creak.** The horn (`encounter.start`) is the loudest clip of the set (-13.7 dB RMS, about 4 dB above the hits) and sustained, and the set cuts it at 1.5 s with a 30 ms fade, so it ended in a crash. It was heard as harsh. `start` now plays `world.opened` (`creak1`, 590 ms, ends by itself, -20 dB RMS); the made fallback is a soft triangle swell.
- **The boss's attack (a wrong or missed answer) was silent on a phone.** The `combat.hurt` clips are almost pure bass: above 800 Hz they sit about 35 dB below their total (-49 against -16 dB RMS), and a phone speaker does not play that. `wrong` now plays `attack-1` to `3`, each a hurt thud mixed with a `combat.blocked` metal clang (above 800 Hz: -27 dB, 22 dB more) and set back to a -3 dBFS peak, with gain 1.4 because the mix is quieter than the hits.
- **Lesson:** the set normalises peaks, not loudness or spectrum, so a clip that measures well can still be inaudible on a phone speaker or too loud. The boss hit clips are also bass-heavy (above 800 Hz about 19 dB under their total); they are audible because the correct-answer chime plays with them.
- **Still not heard by the author:** all of this is from measurements. The player's ear on a real phone is the check.

- **The cooldown reset is outside the contract for now.** `POST /api/demo/reset-cooldowns` is declared in `backend/internal/api/admin.go` (`RouteDemoResetCooldowns`) and called by path from `frontend/src/features/booth/BoothPage.tsx`, since C0 (`docs/API.md`, `backend/internal/model/`, `frontend/src/types/`) is held by St1viG. It should move into `model.Routes` and `docs/API.md`. It takes no token, as the team chose for the demo: before a real event, guard it or remove it. It sends a new snapshot only to players who had a cooldown, and announces nothing (no `game.reset`), so the flags and the fights that are on are not disturbed.

## Players hit harder (2026-12-06, STRONGER-HITS)

- **Decision:** the bosses were too strong, so the player's damage went up by about half: a correct answer 10 to 15, the crits 15 to 25 (3 stacks) and 20 to 35 (6 stacks). Boss health (130), the damage bosses deal (20 wrong, 10 missed) and the escalation are unchanged, so the only thing that moved is how fast the player wins. An unbroken chain now kills a 130 health boss in 6 answers instead of 9, and with no crits it takes 9 instead of 13.
- **Why damage and not boss health:** the boss health bar would still read 130 and the fight keeps its shape; the crit tiers must stay above the correct damage and in order (`Config.Validate`), so all three values moved together.
- **Gotcha:** these are defaults. Settings the server has saved win over them (`NewSettings`), so a server with an existing database keeps the old damage until it is changed in the admin panel or the database is wiped.
- Still a placeholder, not the balance task I5: it has not been tried against real players.

## Score ticks by the flags (2026-12-06, FLAG-TICKS)

- **Decision:** the "+N" by a flag is worked out on the client, by comparing each holder's score in two snapshots of the venue (`flagGains` in `frontend/src/features/hub/flagTicks.ts`). Nothing new on the server or in the contract: the server already pays the flags every 10 s (`payEvery`) and refreshes the displays when it does.
- **Who gets which points:** a holder's gain goes to the flags they took since the last snapshot (the capture points), or else is shared between the flags they kept by `passivePointsPerMinute`. So a capture reads "+100" or "+102" (a payout landing in the same snapshot), and a kept flag "+2" at the default rate.
- **Gotchas:** only players in the snapshot's leaderboard (the top 20) can show a tick, and a loss shows nothing. The Hub polls every 10 s, so on a phone a tick shows at most once a poll, and the first snapshot after opening the Hub shows none. The player app's mock and the booth's `?mock=1` both pay passive points, so the Hub shows ticks in mock mode too.
- **The player app's mock must host every boss the Hub draws a room for, and ask each boss its own questions.** It once had no CLion spot, so the map put a second Twin Dragons in CLion's room, and one shared question bank, so PyCharm asked about Rust and C++. `api/mock/questions.ts` copies a few questions from each pool; `content.test.ts` checks both.
- Ticks are removed by their own timer, not the effect's cleanup: the booth gets snapshots more often than a tick lasts (1.8 s), and a cleanup on the next snapshot would have left them on the map.
## Music (2026-12-06)

- **One looped track in the player app,** started from `main.tsx` for the player app only, so the booth TV and the other pages stay silent. It shares the `bb.sound` button with the effects; there is no separate music setting.
- **Through Web Audio:** the `<audio>` element goes into a `MediaElementSource` and the master gain, because iPhones ignore an element's `volume`. `MUSIC_GAIN` 0.3 on top of `MASTER_VOLUME` 0.18 keeps it well under the effects. Like the effects it waits for the first tap, and it pauses while the page is hidden.
- **Size:** the Mixkit file was 4.3 MB at 256 kbps; it is re-encoded to 96 kbps (1.6 MB) and only fetched once the music starts.
- **Not heard:** built and tested only.

## The booth is the twin dragons (2026-12-06)

- **The seeded booth hosts IntelliJ IDEA, not the first pool (CLion).** With CLion at the booth, the Hub put the booth in CLion's room (north west) and the real CLion spot in the spare hut on the lake, so the map showed two CLions and called the CLion room "JetBrains booth". The team's booth is the dragons, so the booth now takes the lava realm. A server with saved POIs keeps its booth's boss; change it in the admin panel.
- **The hut on the lake is no longer a room.** It only held whatever spot had no room of its own. The Twin Dragons stone (`spot-1`) shares its boss with the booth, so it has no room on the Hub; the venue map still shows it.

## Frontend and API on two hosts (2026-12-07, online demo)

- **Decision:** the online demo lives on the long-lived `online` branch. `main` stays the venue project and is merged into `online`, never the other way round. Everything the demo adds keeps the venue behaviour by default, so the branch stays a superset of main.
- **Decision:** CORS allows exactly the origin of `PUBLIC_URL` (`backend/internal/api/cors.go`). There is no list of allowed origins.
  - Why: `PUBLIC_URL` is already the frontend's address (QR links), and the WebSocket origin check already trusts it (`ws.go`). One setting cannot drift from the other.
  - At the venue the page and the API share an origin, so the headers change nothing.
  - No `Allow-Credentials`: auth is a bearer token, never a cookie.
- **Gotcha:** a request with an `Authorization` header or a JSON body is not "simple", so the browser sends an `OPTIONS` preflight first. The mux answered it 405. The middleware answers preflights from the allowed origin before the mux sees them.
- **Decision:** the frontend gets the API's address at build time (`VITE_API_URL`, `frontend/src/api/endpoint.ts`). It is the default of both `createApiClient` and `createLiveTransport`, so no page passes it by hand.
  - Why not a rewrite on Vercel: Vercel's rewrites proxy HTTP but not WebSockets, and the game needs one.
- **Decision:** `deploy/docker-compose.api.yml` takes `backend` and `backup` from `docker-compose.yml` with `extends`, and has its own Caddy without the frontend. A profile on the main file would not work: its Caddy waits for the one-shot frontend build to finish (`depends_on`).

## Online mode (2026-12-07, online demo)

- **Decision:** one flag on each side, `GAME_MODE` on the server and `VITE_GAME_MODE` in the build, both defaulting to the venue. The frontend does not ask the server for its mode: the registration screen has to know before any call, and the two are deployed together anyway. With mismatched settings the server refuses: a venue server answers a tap `online_only`, and asks for the email the online page did not send.
- **Decision:** a tap is `POST /api/pois/{poiId}/fight`, which runs the existing `Rounds.scan` with a POI id instead of a decoded code (`game.Rounds.Fight`). Every refusal of a scan (holder, cooldown, full, running, paused) applies unchanged, and the app keeps the answer as a scan's (`scanned`), so the join, battle and refusal screens needed no change. An unknown POI is `not_found`, not `invalid_code`.
- **Decision:** online settings only seed a new database (`model.OnlineConfig()`); a saved config always wins, as with `DefaultConfig()`. The game is started at boot, not on every request, so an admin's pause or wipe holds.
- **Gotcha:** sealed rows of the Dungeons had no action at all, since at the venue a player finds a sealed spot by walking to it. Online that left no way to fight it from the list, so sealed rows get the button there and keep their boss hidden.
- **Gotcha:** Vite refuses a second dev server of the same project (`vite:command-lock`). The online Playwright project runs its own server on `E2E_PORT + 1` with `--bypass-lock`, as `e2e-real/stack.ts` already does.

## Saving with Google (2026-12-07, online demo)

- **Decision:** Google sign-in rather than email and password. Visitors to a portfolio demo will not make a password, and the server stores none. A forgotten password would need email sending to recover.
- **Decision:** the server keeps only the ID token's subject (`PlayerRecord.GoogleSub`). It keeps no email, name or picture, so the privacy page has little to say and the database little to lose. The frontend sends Google's credential, and the server checks it with `github.com/coreos/go-oidc/v3`: Google's keys, issuer, audience = `GOOGLE_CLIENT_ID`, and expiry. That library is smaller than `google.golang.org/api/idtoken`.
- **Decision:** a sign-in adds a token (`PlayerRecord.ExtraTokenHashes`, at most 10, the oldest dropped), so other devices stay signed in. The first token keeps its own column. The extra ones are JSON in `players.extra_token_hashes` (migration 4), as the stats are.
- **Decision:** the post-fight prompt to save reuses the email prompt's "Later" (`emailSkippedFor`). The online demo never shows the email prompt, so the two cannot clash. It shows once `profile.stats.bossesFought` is not empty, and not on `needsEmail`. The client sets `needsEmail` after every fight, and the server's next snapshot unsets it in online mode.
- **Gotcha:** a store that signs a guest device in as a saved player signs the guest out first. Otherwise the guest's round, result and cooldowns would show as the saved player's.
- **Gotcha:** the mock's live socket looked players up by their first token only, so a mock sign-in was dropped as soon as the socket said hello. Both the REST calls and the socket now go through `playerWithToken`.
- **Not checked:** a real Google client. Every test uses a stand-in, on the server (`fakeGoogle`) and in the app (`mock:` credentials). The first deploy is the check: the consent screen, a sign-in on a phone, and the server reaching Google's keys.

## Vercel Web Analytics (2026-12-08, online demo)

- **Decision:** `@vercel/analytics` is injected only when the build is both production and online (`frontend/src/lib/analytics.ts`). Vercel serves `/_vercel/insights/script.js` only for its own deployments; on Caddy that path falls back to `index.html`, which `nosniff` refuses as a script. The dev server and the e2e suites are not production, so tests never load the script.
- **Decision:** every event is sent without its query string and hash. A scan link (`/scan?code=`) carries the spot's code, and the booth page takes a link in `?url=`.
