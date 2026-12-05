# Features

A capture-the-flag game played around the venue. Players register at our booth, walk to a point of interest (POI), scan its QR code and fight that POI's JetBrains boss in a fast quiz. Winning captures the flag.

Check a box once the feature works end to end. Add `(in progress)` after one that someone is building. Rules and open questions are in the linked files.

## Players and POIs ([flags and scoring](features/flags-and-scoring.md))

- [ ] Registration at our booth with a username
- [ ] Email registration after the first fight, once the player has points, with consent to store it
- [ ] POIs around the venue, in addition to our booth
- [ ] Tablet at each POI with a QR code that refreshes every few seconds
- [ ] Scanning the code starts a fight at that POI, or joins the one forming there
- [ ] Game state kept on the server, with a local copy on the phone to recover from short connection drops

## Boss fight ([details](features/boss-fight.md))

- [ ] Bosses with their own health
- [ ] Rounds with no time limit, lasting until the boss or every player is dead
- [ ] Join window of 15 seconds after the first player scans; the round starts solo if nobody joins
- [ ] Stream of timed multiple-choice questions, a few seconds each
- [ ] Large question pool per boss
- [ ] Server-side answer checking
- [ ] Correct answers damage the boss
- [ ] Answer chains build stacks that cause critical hits
- [ ] Wrong and missed answers cost the player health, not points
- [ ] Death, which takes the player out of the round and costs points (the score can go below zero)
- [ ] Group fight ends at the first kill; players still alive get 0 points
- [ ] 15 minute cooldown per POI after a fight, while other POIs stay open
- [ ] Rounds of up to 5 players, each fighting the boss 1 on 1 and racing to kill it first
- [ ] Players who scan during a running round see that a fight is in progress (no queue)

## Flags and scoring ([details](features/flags-and-scoring.md))

- [ ] The player who kills the boss (first, in a group fight) captures the flag, if also faster than the current holder
- [ ] No capture if nobody kills the boss
- [ ] Capturing a flag awards fixed points
- [ ] Owned flags earn passive points that decay to a floor
- [ ] Flag holder cannot fight for their own flag
- [ ] All flags and cooldowns reset every 2 hours, keeping player points
- [ ] Hot zones that adjust rewards by flag popularity (experimental)

## Venue display and admin ([details](features/display-and-admin.md))

- [ ] Leaderboard, map, live stats and event messages on JetBrains screens
- [ ] Live view of an active fight
- [ ] DungeonMaster admin panel that configures the whole game
- [ ] One-click start, pause and reset
- [ ] Resuming after a pause removes all flags and clears cooldowns, keeping points
- [ ] Configurable time of peace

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

- [ ] Sprites and animations for bosses, players and flags
- [ ] Particle effects
- [ ] Game UI

## Ideas (not decided)

- Music and sound effects

## Open questions

- Which bosses ship ready for the event, and how many?
- Are boss questions about the language only, or also about IDE features such as refactorings, inspections and shortcuts? The challenge brief asks for the latter.
