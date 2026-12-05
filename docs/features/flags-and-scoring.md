# Flags and scoring

## Players

- A player registers at our booth with a username.
- After their first fight, once they have points, they register an email and agree to it being stored.

## POIs

- Besides our booth, there are points of interest around the venue, each with a flag and a boss.
- Each POI has a tablet showing a QR code that refreshes every few seconds, so a screenshot of it cannot be used to fight remotely.

## Capturing a flag

- Killing the boss is the only way to capture a flag, and the only way to earn points in a fight. Holding a flag also earns passive points (see below).
- In a solo fight, the player wins by killing the boss. In a group fight, only the first player to kill it wins. See [boss fight](boss-fight.md).
- If the flag already has a holder, the winner must also be faster than the holder's time. Otherwise nobody captures it and nobody earns points.
- The new holder's time becomes the one to beat.

## Points

- Capturing a flag awards a fixed number of points.
- Each owned flag earns its holder passive points.
- The passive rate falls over time until it reaches a floor.
- A player the boss kills loses points, in a solo or a group fight. This is the only way to lose points; losing health on wrong or missed answers costs no points.
- A score can go below zero.
- In a group fight, players who are still alive when someone else kills the boss get 0 points.

## Resets, pause and time of peace

- All flags reset every 2 hours, leaving every flag uncaptured. The reset also clears every fight cooldown. Player points are kept. The reset runs on its own clock, and the interval is set in the admin panel.
- Admins can pause the game. When the game resumes, everything is reset: all flags are removed and all cooldowns are cleared. Points earned until then are kept.
- Admins (the "DungeonMaster") can configure a time of peace, such as overnight or after closing. No passive points are earned during it.

## Saving state

- The server holds the real game state and keeps it across a restart.
- The phone keeps a local copy, such as the player token and the running fight, to recover from a short connection drop.
- The local copy is never trusted for points or results, because players can edit it.

## Hot zones (experimental)

- Flags with more visits earn more or less than others, to account for location or how widely a language is known (far more people know Python than Rust).

## Open questions

- Is the email verified, for example with a code or link?
- What happens to the points and flags of a player who never gives an email?
- Can players start fights during a time of peace?
- Does passive decay pause during a time of peace?
- What happens to rounds that are running when the game is paused?
- After a pause, does the 2 hour reset clock start again from the resume?
- What happens to a fight that is running when the reset hits?
- In hot zones, do popular flags earn less or more?
