# Features

A capture-the-flag game played around the venue. Players register at our booth, walk to a point of interest (POI), scan its QR code and fight that POI's JetBrains boss in a fast quiz. Winning captures the flag, if the winner is also faster than the current holder.

Check a box once the feature works end to end. Add `(in progress)` after one that someone is building. Rules and open questions are in the linked files.

## Players and POIs ([flags and scoring](features/flags-and-scoring.md))

- [ ] Registration at our booth with a username, followed by the first fight there (in progress): player service ready, not yet served by the running server
- [ ] Unregistered players who scan a POI away from our booth are sent to our booth
- [ ] Email registration after the first fight, whatever the score, with consent to store it (in progress): player service ready, not yet served by the running server
- [ ] POIs around the venue, in addition to our booth
- [ ] Tablet at each POI with a QR code that refreshes every few seconds (in progress): page at `/tablet`, built against fake data, waiting for the backend
- [ ] Scanning the code starts a fight at that POI, or joins the one forming there
- [ ] Game state kept on the server, with a local copy on the phone to recover from short connection drops

## Boss fight ([details](features/boss-fight.md))

- [ ] Bosses with their own health (in progress)
- [ ] Rounds with no time limit, lasting until a boss is killed or every player is dead or gone
- [ ] Questions get harder and deal more damage to both sides the longer a round runs (in progress): quiz engine ready, not yet used by a round
- [ ] Join window of 15 seconds after the first player scans; the round starts solo if nobody joins
- [ ] Stream of timed multiple-choice questions, a few seconds each, that never pause, even on a connection drop (in progress): quiz engine ready, not yet used by a round
- [ ] Large question pool per boss, about 80% on the language and 20% on IDE features (in progress)
- [ ] Server-side answer checking (in progress): quiz engine ready, not yet used by a round
- [ ] After answering, a player learns whether they were right, never which choice was (in progress): quiz engine ready, not yet used by a round
- [ ] Correct answers damage the boss (in progress)
- [ ] Answer chains build stacks that cause critical hits (in progress)
- [ ] Wrong and missed answers cost the player health, not points (in progress)
- [ ] Death, which takes the player out of the round and costs points (the score can go below zero) (in progress)
- [ ] Same questions in the same order for every player in a round (in progress): quiz engine ready, not yet used by a round
- [ ] Each player moves through the questions at their own pace (in progress): quiz engine ready, not yet used by a round
- [ ] A wrong or missed answer resets the stacks (in progress)
- [ ] One fight at a time per player
- [ ] No new fights in the last minutes before a scheduled time of peace or game end
- [ ] Fights running at a pause, flag reset or game end are cancelled, with no points or cooldown
- [ ] Fight time measured by the server from round start to the killing answer
- [ ] Group fight ends at the first kill; players still in it get 0 points
- [ ] Leaving a fight at any time, for the same point loss as death and a cooldown (in progress)
- [ ] Leaving during the join window costs nothing (in progress)
- [ ] 15 minute cooldown per POI, starting when the player is out of the round, while other POIs stay open (in progress)
- [ ] Rounds of up to 5 players, each fighting the boss 1 on 1; in a group fight they race to kill it first
- [ ] Players who scan during a running round, or when a forming round is full, are told to wait (no queue)
- [ ] Players on cooldown see a countdown; flag holders are told the flag is theirs

## Flags and scoring ([details](features/flags-and-scoring.md))

- [ ] The player who kills the boss (first, in a group fight) captures the flag, if also faster than the current holder (in progress)
- [ ] No capture if nobody kills the boss (in progress)
- [ ] Capturing a flag awards fixed points (in progress)
- [ ] Owned flags earn passive points that decay to a floor (in progress)
- [ ] Flag holder cannot fight for their own flag (in progress)
- [ ] All flags and cooldowns reset every 2 hours, keeping player points
- [ ] Hot zones that adjust rewards by flag popularity (experimental)

## Venue display and admin ([details](features/display-and-admin.md))

- [ ] Leaderboard, map, live stats and event messages on JetBrains screens (in progress): page at `/display`, built against a simulation, waiting for the backend
- [ ] Live view of an active fight (in progress): on the same page
- [ ] DungeonMaster admin panel that configures the whole game (in progress): page at `/admin`, built against a mock, waiting for the backend
- [ ] One-click start, pause and reset (in progress): buttons in the admin panel
- [ ] Admin panel protected by a shared password (in progress): login form, session kept per browser tab
- [ ] Two resets: reset map (keeps points) and wipe game (in progress): wipe needs the word WIPE typed
- [ ] No fights and no passive points during a pause
- [ ] Resuming after a pause removes all flags and clears cooldowns, keeping points
- [ ] Time of peace, scheduled in advance, which works the same as a pause
- [ ] Live stats in the admin panel: players, fights and captures per POI (in progress): refreshed every 5 s
- [ ] Prizes for the players who held each leaderboard place the longest

## Bosses

Organizers pick the active bosses in the admin panel, so the more bosses are ready, the more they can choose from. The list below is a starting set, not a limit.

- [ ] CLion
- [ ] RustRover
- [ ] PyCharm
- [ ] IntelliJ IDEA
- [ ] WebStorm

## Building with JetBrains Air

- [ ] Development done with several Air agents, with Claude as the runner
- [ ] Agent work logged in `docs/AIR_LOG.md` for the demo

## Look and feel

- [ ] Art style (to be made later; placeholders until then)
- [ ] Sprites and animations for bosses, players and flags (in progress): placeholder sheets and packer ready, real art to come
- [ ] Particle effects (in progress): player and effects ready, not yet used by a game screen
- [ ] Game UI (in progress): fonts, theme, icons, button, panel and health bar ready, no game screens yet

## Ideas (not decided)

- Music and sound effects

## Open questions

- Which bosses ship ready for the event, and how many?
