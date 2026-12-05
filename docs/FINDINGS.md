# Findings

## Decisions (2026-12-05)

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
- **A score can go below zero.** Death has to cost something even for a new player with no points yet.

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

## Decisions (2026-12-05, FE-QA: review of the player app)

- **The reducer ignores a snapshot or a scan answer older than the newest fight event it has applied (`eventAt`).** The HTTP snapshot and the WebSocket messages race, and an old snapshot could bring back an ended round or a question already answered. The first snapshot is always accepted so that boot finishes.
- **A tap answers the question it was made on.** `answer(choice, seq)` refuses a `seq` that is no longer open, so a tap that lands as the next question arrives is not sent for it.
- **Any request answered `unauthorized` signs the player out.** After a wipe the token is dead, and it must not leave the player stuck on a screen whose requests all fail.
- **A `finishing` screen covers the gap between the player being out of the round and `fight.result` arriving.** Without it the profile or the email prompt flashed for a moment. If the result has not come after 1.5 s the app asks the server for it again.

## Gotchas (2026-12-05, FE-QA)

- **The clock offset takes the largest of the last 8 samples, so a phone clock that is corrected stays wrong for up to 8 messages (about 80 s).** Left as is.

## Decisions (2026-12-05, BE5, combat math)

- **Grown damage drops fractions, and does not compound.** 10 damage after one escalation step is 12, and after two it is 15. Health is a whole number, and the percent is of the base damage.
- **The damage reported for a question is the health actually taken.** A 20 damage blow on 5 remaining health reports 5, so damage numbers always match the health bars.
- **A question resolved after a fighter or their boss is out of health is refused (`boss.ErrOver`).** A deadline that passes just after the killing answer then changes nothing.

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
