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

## Decisions (2026-12-05, round rules)

These replace the squad capture rule and the 3 hour reset above.

- **A round has at most 5 players, and each fights the boss on their own.** Only the fastest kill wins the round. There is no shared damage or shared reward, which keeps the rule the same for every player and closes the gap where friends could join each other's fights to skip the time rule.
- **Killing the boss is the only way to earn points.** If nobody kills it within the minute, nobody earns points and the flag stays as it is.
- **To take a held flag, the winner must also beat the holder's time.**
- **Flags reset every 2 hours, on their own clock.** The reset also limits how long one very fast run can lock a flag, so the holder's time does not ease.
- **A player who scans during a running round sees that a fight is in progress, with no queue.** A queue adds complexity for little gain in 1 minute rounds.
