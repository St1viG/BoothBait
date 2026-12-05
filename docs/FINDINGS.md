# Findings

## Decisions (2026-12-05)

- **POI QR codes are shown on tablets and update dynamically.** A static code could be shared and used remotely.
- **Players register with a username first, and an email after their first fight once they have points.**
- **The live view needs no special protection against leaking questions.** The question pool is planned to be large.
- **Boss health scales with squad size.** Replaced: squads are gone, and each player fights their own copy of the boss (see the round rules below).
- **Answers are checked on the server.** This is a must.

## Decisions (2026-12-05, game rules)

- **A solo player captures a flag by killing the boss faster than the current holder.** Recapturing needs more than a kill, so holding a flag means something.
- **In a squad fight, the player who dealt the most damage captures the flag.** A last hit is luck, damage reflects the work.
- **Passive points stay.** Holding a flag keeps paying off between fights.
- **Bosses are configurable.** CLion, RustRover and PyCharm are examples; organizers should be able to pick from more.
- **All flags reset every 3 hours, and points are kept.** Late arrivals get a fresh map.
- **Fight rounds last 1 minute, with a 10 to 15 second join window.** Short rounds keep players moving through the booth game. Replaced: rounds have no time limit and the join window is 15 seconds (see below).
- **The 15 minute cooldown is per POI.** Players can keep playing at POIs where they have not fought recently.
- **The QR code refreshes every few seconds.** A code that stays valid longer can be screenshotted and shared for remote fights.
- **State is kept on the server, with a local copy on the phone.** The server is the source of truth because players can edit local storage; the local copy only bridges short connection drops.
- **Players lose points only when they die.** Wrong and missed answers cost health, not points.
- **The admin panel configures everything.** Booth staff have no technical background.
- **Development uses several JetBrains Air agents, with Claude as the runner.** Using Air is required by the challenge and must be shown in the demo.

## Decisions (2026-12-05, round rules)

These replace the squad capture rule and the 3 hour reset above.

- **A round has at most 5 players, and each fights the boss on their own.** Only the fastest kill wins the round. There is no shared damage or shared reward, which keeps the rule the same for every player and closes the gap where friends could join each other's fights to skip the time rule.
- **Killing the boss is the only way to earn points in a fight.** Passive points from a held flag are the other source. If nobody kills the boss, nobody earns points and the flag stays as it is.
- **To take a held flag, the winner must also beat the holder's time.**
- **Flags reset every 2 hours, on their own clock.** The reset also limits how long one very fast run can lock a flag, so the holder's time does not ease.
- **A player who scans during a running round sees that a fight is in progress, with no queue.** A queue adds complexity for little gain in short rounds.

## Decisions (2026-12-05, group fights, pause and reset)

These refine the round rules above.

- **The join window is 15 seconds, and a round can start with one player.** Nobody has to join, so a lone player is never stuck waiting.
- **A round with one player is a solo fight; with 2 to 5 players it is a group fight.** Each player still fights the boss 1 on 1.
- **A group fight ends at the first kill, and everyone still alive gets 0 points.** Once someone has killed the boss nobody else can win, so the others stop fighting instead of risking points for nothing.
- **Losing a solo fight gives negative points.** A solo player has no one to race, so the risk of losing points is what keeps the fight meaningful. Refined below: points are lost only on death.
- **Resuming after a pause resets everything except points.** All flags are removed and all cooldowns are cleared, so play restarts on a fresh map without wiping what players earned.
- **The 2 hour flag reset also clears cooldowns.** It is the same kind of fresh start as a pause.

## Decisions (2026-12-05, rounds without a time limit)

These replace the 1 minute round above.

- **A round has no time limit. It ends when the boss is killed or every player in it has died.** Missed answers cost health too, so a round cannot run forever.
- **Wrong and missed answers cost health, never points. Points are lost only when the boss kills the player, in a solo or a group fight.** One rule for both fight types, and a bad answer is already punished through health.
- **A score can go below zero.** Death has to cost something even for a new player with no points yet.
