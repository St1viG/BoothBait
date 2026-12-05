# Features

A capture-the-flag game played around the venue. Players register at our booth, walk to a point of interest (POI), scan its QR code and fight that POI's JetBrains boss in a fast quiz. Winning captures the flag, if the winner is also faster than the current holder.

Check a box once the feature works end to end. Add `(in progress)` after one that someone is building. Rules and open questions are in the linked files.

## Players and POIs ([flags and scoring](features/flags-and-scoring.md))

- [x] Registration at our booth with a username, followed by the first fight there (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [x] Unregistered players who scan a POI away from our booth are sent to our booth (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [x] Email registration after the first fight, whatever the score, with consent to store it (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [x] POIs around the venue, in addition to our booth (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] Tablet at each POI with a QR code that refreshes every few seconds (in progress): page at `/tablet` and the codes, pairing and tablet data ready, not yet served by the running server
- [x] Scanning the code starts a fight at that POI, or joins the one forming there (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] Game state kept on the server, with a local copy on the phone to recover from short connection drops

## Boss fight ([details](features/boss-fight.md))

- [ ] Bosses with their own health (in progress): round logic ready, not yet served by the running server
- [ ] Rounds with no time limit, lasting until a boss is killed or every player is dead or gone (in progress): round logic ready, not yet served by the running server
- [ ] Questions get harder and deal more damage to both sides the longer a round runs (in progress): round logic ready, not yet served by the running server
- [ ] Join window of 15 seconds after the first player scans; the round starts solo if nobody joins (in progress): round logic ready, not yet served by the running server
- [ ] Stream of timed multiple-choice questions, a few seconds each, that never pause, even on a connection drop (in progress): round logic ready, not yet served by the running server
- [ ] Large question pool per boss, about 80% on the language and 20% on IDE features (in progress)
- [x] Server-side answer checking (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] After answering, a player learns whether they were right, never which choice was (in progress): round logic ready, not yet served by the running server
- [x] Correct answers damage the boss (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] Answer chains build stacks that cause critical hits (in progress): round logic ready, not yet served by the running server
- [ ] Wrong and missed answers cost the player health, not points (in progress): round logic ready, not yet served by the running server
- [ ] Death, which takes the player out of the round and costs points (the score can go below zero) (in progress): round logic ready, not yet served by the running server
- [ ] Same questions in the same order for every player in a round (in progress): round logic ready, not yet served by the running server
- [ ] Each player moves through the questions at their own pace (in progress): round logic ready, not yet served by the running server
- [ ] A wrong or missed answer resets the stacks (in progress): round logic ready, not yet served by the running server
- [ ] One fight at a time per player (in progress): round logic ready, not yet served by the running server
- [ ] No new fights in the last minutes before a scheduled time of peace or game end (in progress): game clock ready, not yet served by the running server
- [ ] Fights running at a pause, flag reset or game end are cancelled, with no points or cooldown (in progress): round logic ready, not yet served by the running server
- [ ] Fight time measured by the server from round start to the killing answer (in progress): round logic ready, not yet served by the running server
- [ ] Group fight ends at the first kill; players still in it get 0 points (in progress): round logic ready, not yet served by the running server
- [ ] Leaving a fight at any time, for the same point loss as death and a cooldown (in progress): round logic ready, not yet served by the running server
- [x] Leaving during the join window costs nothing (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] 15 minute cooldown per POI, starting when the player is out of the round, while other POIs stay open (in progress): round logic ready, not yet served by the running server
- [ ] Rounds of up to 5 players, each fighting the boss 1 on 1; in a group fight they race to kill it first (in progress): round logic ready, not yet served by the running server
- [ ] Players who scan during a running round, or when a forming round is full, are told to wait (no queue) (in progress): round logic ready, not yet served by the running server
- [ ] Players on cooldown see a countdown; flag holders are told the flag is theirs (in progress): round logic ready, not yet served by the running server

## Flags and scoring ([details](features/flags-and-scoring.md))

- [ ] The player who kills the boss (first, in a group fight) captures the flag, if also faster than the current holder (in progress): round logic ready, not yet served by the running server
- [ ] No capture if nobody kills the boss (in progress): round logic ready, not yet served by the running server
- [x] Capturing a flag awards fixed points (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] Owned flags earn passive points that decay to a floor (in progress)
- [ ] Flag holder cannot fight for their own flag (in progress): round logic ready, not yet served by the running server
- [ ] All flags and cooldowns reset every 2 hours, keeping player points (in progress): game clock ready, not yet served by the running server
- [ ] Hot zones that adjust rewards by flag popularity (experimental)

## Venue display and admin ([details](features/display-and-admin.md))

- [ ] Leaderboard, map, live stats and event messages on JetBrains screens (in progress): page at `/display`, built against a simulation, waiting for the backend
- [ ] Live view of an active fight (in progress): on the same page
- [ ] DungeonMaster admin panel that configures the whole game (in progress): page at `/admin`, built against a mock, waiting for the backend
- [x] One-click start, pause and reset (start checked end to end by `backend/cmd/server/wired_test.go`; pause and reset by the admin API tests; the buttons are not clicked through yet)
- [x] Admin panel protected by a shared password (the API side: login with the right and a wrong password, checked by a real run and `wired_test.go`; the login form is not clicked through yet)
- [ ] Two resets: reset map (keeps points) and wipe game (in progress): wipe needs the word WIPE typed
- [ ] No fights and no passive points during a pause (in progress): game clock ready, not yet served by the running server
- [ ] Resuming after a pause removes all flags and clears cooldowns, keeping points (in progress): game clock ready, not yet served by the running server
- [ ] Time of peace, scheduled in advance, which works the same as a pause (in progress): game clock ready, not yet served by the running server
- [ ] Live stats in the admin panel: players, fights and captures per POI (in progress): refreshed every 5 s
- [ ] Prizes for the players who held each leaderboard place the longest

## Bosses

Organizers pick the active bosses in the admin panel, so the more bosses are ready, the more they can choose from. The list below is a starting set, not a limit.

- [ ] CLion
- [ ] RustRover
- [ ] PyCharm
- [ ] IntelliJ IDEA
- [ ] WebStorm

## Trying the game

- [x] Test mode on the dev server (`?test=1`): fight any boss from a menu as often as wanted, with no sign-up, QR code, cooldown or email prompt. It runs in the browser on the mock server, never against the real game

## Building with JetBrains Air

- [ ] Development done with several Air agents, with Claude as the runner
- [ ] Agent work logged in `docs/AIR_LOG.md` for the demo

## Look and feel

- [ ] Art style (to be made later; placeholders until then)
- [ ] Sprites and animations for bosses, players and flags (in progress): placeholder sheets and packer ready, real art to come
- [x] Particle effects in the player app: hit and crit on the boss, stack and damage on the player, death and capture on the result; none with reduced motion
- [x] Sound effects in the player app, made with the Web Audio API (no files): correct, wrong, crit, boss hit, death, victory, countdown ticks; a sound button on the join, battle and result screens, saved as `bb.sound`
- [x] A short vibration on a wrong answer and on death, where the phone allows it
- [ ] Game UI (in progress): fonts, theme, icons, button, panel and health bar ready, no game screens yet

## Ideas (not decided)

- Music (sound effects are done)

## Open questions

- Which bosses ship ready for the event, and how many?
