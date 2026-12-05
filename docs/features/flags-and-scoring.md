# Flags and scoring

## Players

- A player registers with a username.
- After their first fight, once they have points, they register an email.

## POIs

- Besides our booth, there are points of interest around the venue, each with a flag and a boss.
- Each POI has a tablet showing a QR code that updates dynamically, to stop remote abuse.

## Points

- Capturing a flag awards a fixed number of points.
- Each owned flag earns its holder passive points.
- The passive rate falls over time until it reaches a floor.
- Losing a fight costs points.

## Resets and time of peace

- All flags reset on a fixed interval, for example every 3 hours. Player points are kept.
- Admins (the "DungeonMaster") can configure a time of peace, such as overnight or after closing. No passive points are earned during it.

## Hot zones (experimental)

- Flags with more visits earn more or less than others, to account for location or how widely a language is known (far more people know Python than Rust).

## Open questions

- Is the email verified, for example with a code or link?
- What happens to the points and flags of a player who never gives an email?
- How often does the QR code change?
- Can a score go below zero?
- Can players start fights during a time of peace?
- Do passive decay and the reset timer pause during a time of peace?
- Does a flag reset also clear retry cooldowns?
- What happens to a fight that is running when the reset hits?
- In hot zones, do popular flags earn less or more?
