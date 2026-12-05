# Flags and scoring

## Players

- A player registers at our booth with a username.
- After their first fight, once they have points, they register an email and agree to it being stored.

## POIs

- Besides our booth, there are points of interest around the venue, each with a flag and a boss.
- Each POI has a tablet showing a QR code that refreshes every few seconds, so a screenshot of it cannot be used to fight remotely.

## Capturing a flag

- Killing the boss is the only way to earn points or capture a flag.
- In each round, only the player who kills the boss fastest can win.
- If the flag already has a holder, the winner must also be faster than the holder's time. Otherwise nobody captures it and nobody earns points.
- The new holder's time becomes the one to beat.

## Points

- Capturing a flag awards a fixed number of points.
- Each owned flag earns its holder passive points.
- The passive rate falls over time until it reaches a floor.
- A player who dies in a fight loses points.

## Resets and time of peace

- All flags reset every 2 hours, leaving every flag uncaptured. Player points are kept. The reset runs on its own clock, regardless of anything else in the game. The interval is set in the admin panel.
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
- Can a score go below zero?
- Can players start fights during a time of peace?
- Does passive decay pause during a time of peace?
- Does a flag reset also clear fight cooldowns?
- What happens to a fight that is running when the reset hits?
- In hot zones, do popular flags earn less or more?
