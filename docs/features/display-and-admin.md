# Venue display and admin

## Display

- JetBrains can cast the leaderboard, the map, live stats and the current game state to their devices.
- A message feed shows what happens, for example "Ana captured the PyCharm flag at the Library".
- While at least one fight is active, part of the screen streams it, so people near the booth can watch.

## Player map

- Behind START, the phone shows the venue map with a numbered pin per POI, and under it each POI's name, boss, flag and hint.
- The map marks the POI whose code the player last scanned. The phone's position is not tracked.
- A player who picks another POI gets an arrow from the last scanned one: a straight line, which turns with the phone's compass if the player allows it and the venue has set the map's heading.

## DungeonMaster (admin)

The admin panel configures the whole game, so booth staff never need code or a terminal.

- The panel is protected by one shared password, set in an environment variable on the server. Logging in gives the browser an admin session.
- Start, pause and reset the game with one click. Resuming after a pause removes all flags and clears all cooldowns, but keeps points.
- Two resets: "reset map" clears flags and cooldowns and keeps points; "wipe game" also deletes players, points and history, after a confirmation.
- Choose the active bosses and which POI hosts which boss.
- Place each POI on the venue map by tapping it, and write a hint for finding it, such as "next to the café, 1st floor".
- Manage question pools and difficulty, and how fast difficulty and damage grow during a round.
- Set join window, fight cooldown, flag reset interval, QR refresh rate and the cutoff for new fights before a time of peace or the game end.
- Set point values: capture, passive rate and floor, death penalty, player health, damage and crit values.
- Schedule a time of peace, which works the same as a pause.
- Configure prizes, which go to the players who held each leaderboard place the longest.
- See live stats: players, fights and captures per POI.

## Open questions

- When several fights are active, which one is streamed? The server sets `featuredRoundId` to the running fight with the most players still in, then the oldest, with a forming round only when none is running (BE12, `docs/FINDINGS.md`); the display uses the same rule if it is null. Not reviewed by the team yet.
