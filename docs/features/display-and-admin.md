# Venue display and admin

## Display

- JetBrains can cast the leaderboard, the map, live stats and the current game state to their devices.
- A message feed shows what happens, for example "Ana captured the PyCharm flag".
- While at least one fight is active, part of the screen streams it, so people near the booth can watch.

## DungeonMaster (admin)

The admin panel configures the whole game, so booth staff never need code or a terminal.

- Start, pause and reset the game with one click. Resuming after a pause removes all flags and clears all cooldowns, but keeps points.
- Choose the active bosses and which POI hosts which boss.
- Manage question pools and difficulty, and how fast difficulty and damage grow during a round.
- Set join window, fight cooldown, flag reset interval and QR refresh rate.
- Set point values: capture, passive rate and floor, death penalty, player health, damage and crit values.
- Schedule a time of peace, which works the same as a pause.
- Configure prizes, which go to the players who held each leaderboard place the longest.
- See live stats: players, fights and captures per POI.

## Open questions

- When several fights are active, which one is streamed?
- Who can open the admin panel, and how is it protected?
- What does the reset button reset: flags and cooldowns only, like a pause, or the whole game including points?
