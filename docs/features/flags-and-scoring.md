# Flags and scoring

## Players

- A new player creates an account from the registration QR code, which holds `<address>/register`: they pick a username, give an email and agree to it being stored. It starts no fight. Our booth's boss has its own code, like every other spot.
- Usernames are unique.
- Registration is open at any time, also before the game starts and during a pause, when the first fight cannot start yet.
- Scanning a POI without an account asks the player to register first, and leads to the form. The booth's code leads straight to it.
- The email is not verified. A player who has none is asked for it after their first fight, a cancelled one included.

## POIs

- Besides our booth, there are points of interest around the venue, each with a flag and a boss.
- Each POI has a tablet showing a QR code that refreshes every few seconds, so a screenshot of it cannot be used to fight remotely. For a demo, the server setting `STATIC_QR` makes these codes fixed so they can be printed, which gives that protection up.
- Our booth's code is fixed and can be printed.

## Capturing a flag

- Killing the boss is the only way to capture a flag, and the only way to earn points in a fight. Holding a flag also earns passive points (see below).
- In a solo fight, the player wins by killing the boss. In a group fight, only the first player to kill it wins. See [boss fight](boss-fight.md).
- If the flag already has a holder, the winner must also be faster than the holder's time: the time it took to kill the boss, as measured by the server (see [boss fight](boss-fight.md)). Otherwise nobody captures it and nobody earns points.
- The new holder's time becomes the one to beat.

## Points

- Capturing a flag awards a fixed number of points.
- Each owned flag earns its holder passive points.
- The passive rate falls over time until it reaches a floor.
- A player the boss kills loses points, in a solo or a group fight.
- A player who leaves a running fight loses the same points as one who dies. Leaving during the join window costs nothing.
- Dying and leaving are the only ways to lose points; losing health on wrong or missed answers costs no points.
- A score never goes below zero. A penalty takes only the points the player has, so a player with none loses nothing by dying or leaving.
- In a group fight, players who are still in the round when someone else kills their boss get 0 points.

## Resets, pause and time of peace

- All flags reset every 2 hours, leaving every flag uncaptured. The reset also clears every fight cooldown. Player points are kept. The reset runs on its own clock, and the interval is set in the admin panel. The clock starts a full interval again when the game is resumed or reopened, and on "reset map".
- Admins can pause the game. While it is paused, no fights start and no passive points are earned. When the game resumes, everything is reset: all flags are removed and all cooldowns are cleared. Points earned until then are kept.
- A time of peace, such as overnight or after closing, is the same thing as a pause. Admins (the "DungeonMaster") can pause by hand or schedule a time of peace in advance.
- Resuming by hand during a time of peace ends it early: the game runs, and no time of peace applies before the one skipped was to end. A pause by hand lasts until an admin resumes, even past a time of peace.
- The game can also have a scheduled end. That is the only way it ends; to end it by hand, an admin sets the end to now. Moving the end later or removing it runs the game again, with scores and flags kept.
- Flags earn no passive points while the game is paused or over, or while the server is down.
- No new fights start in the last minutes before a scheduled time of peace or the scheduled end (see [boss fight](boss-fight.md)).
- Fights that are still running when a pause starts, when the flags reset or when the game ends are cancelled, with no points gained or lost and no cooldown.
- Admins have two resets. "Reset map" removes all flags and clears all cooldowns, keeping points, and cancels running fights like the 2 hour reset does. "Wipe game" also deletes players, points and history, and asks for confirmation first. Settings, POIs, question pools and tablet pairings stay, and the game goes back to not started.

## Saving state

- The server holds the real game state and keeps it across a restart.
- The phone keeps a local copy, such as the player token and the running fight, to recover from a short connection drop.
- The local copy is never trusted for points or results, because players can edit it.

## End of the game and prizes

- Prizes go by how long a player held a place on the leaderboard. The player who spent the longest time in first place gets the first prize.
- The other prizes follow the same rule for their place: the longest time in second place gets the second prize, and so on.

## Hot zones (experimental)

- Flags with more visits earn more or less than others, to account for location or how widely a language is known (far more people know Python than Rust).

## Open questions

- What happens to the points and flags of a player who never gives an email?
- In hot zones, do popular flags earn less or more?
- Does time on the leaderboard count during a pause?
- What if one player has the longest time in more than one place, or two players have the same time?
- Does our booth also have a flag that can be captured, or only the first fight?
