# Features

A capture-the-flag game played around the venue. Players walk to a point of interest (POI), scan its QR code and fight that POI's JetBrains boss in a fast quiz. Winning captures the flag.

Check a box once the feature works end to end. Add `(in progress)` after one that someone is building. Rules and open questions are in the linked files.

## Players and POIs ([flags and scoring](features/flags-and-scoring.md))

- [ ] Registration with a username
- [ ] Email registration after the first fight, once the player has points
- [ ] POIs around the venue, in addition to our booth
- [ ] Tablet at each POI with a dynamically updating QR code
- [ ] Scanning the code starts a fight with that POI's boss

## Boss fight ([details](features/boss-fight.md))

- [ ] Bosses with their own health
- [ ] Stream of timed multiple-choice questions, a few seconds each
- [ ] Large question pool per boss
- [ ] Server-side answer checking
- [ ] Correct answers damage the boss
- [ ] Answer chains build stacks that cause critical hits
- [ ] Wrong and missed answers damage the player
- [ ] Death and point loss on defeat
- [ ] 15 minute retry cooldown
- [ ] Squad fights that others can join
- [ ] Boss health that scales with squad size

## Flags and scoring ([details](features/flags-and-scoring.md))

- [ ] Capturing a flag awards fixed points
- [ ] Owned flags earn passive points that decay to a floor
- [ ] Flag holder cannot fight for their own flag
- [ ] Periodic reset of all flags (for example every 3 hours), keeping player points
- [ ] Hot zones that adjust rewards by flag popularity (experimental)

## Venue display and admin ([details](features/display-and-admin.md))

- [ ] Leaderboard, map and current state on JetBrains screens
- [ ] Live view of an active fight
- [ ] DungeonMaster admin panel
- [ ] Configurable time of peace

## Bosses

- [ ] CLion
- [ ] RustRover
- [ ] PyCharm

## Look and feel

- [ ] Sprites and animations for bosses, players and flags
- [ ] Particle effects
- [ ] Game UI

## Ideas (not decided)

- Music and sound effects

## Open questions

- Which other JetBrains products become bosses?
