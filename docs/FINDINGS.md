# Findings

## Decisions (2026-12-05)

- **POI QR codes are shown on tablets and update dynamically.** A static code could be shared and used remotely.
- **Players register with a username first, and an email after their first fight once they have points.**
- **The live view needs no special protection against leaking questions.** The question pool is planned to be large.
- **Boss health scales with squad size.**
- **Answers are checked on the server.** This is a must.

## Decisions (2026-12-05, game rules)

- **A solo player captures a flag by killing the boss faster than the current holder.** Recapturing needs more than a kill, so holding a flag means something.
- **In a squad fight, the player who dealt the most damage captures the flag.** A last hit is luck, damage reflects the work.
- **Passive points stay.** Holding a flag keeps paying off between fights.
- **Bosses are configurable.** CLion, RustRover and PyCharm are examples; organizers should be able to pick from more.
- **All flags reset every 3 hours, and points are kept.** Late arrivals get a fresh map.
- **Fight rounds last 1 minute, with a 10 to 15 second join window.** Short rounds keep players moving through the booth game.
- **The 15 minute cooldown is per POI.** Players can keep playing at POIs where they have not fought recently.
- **The QR code refreshes every few seconds.** A code that stays valid longer can be screenshotted and shared for remote fights.
- **State is kept on the server, with a local copy on the phone.** The server is the source of truth because players can edit local storage; the local copy only bridges short connection drops.
- **Players lose points only when they die.**
- **The admin panel configures everything.** Booth staff have no technical background.
- **Development uses several JetBrains Air agents, with Claude as the runner.** Using Air is required by the challenge and must be shown in the demo.
