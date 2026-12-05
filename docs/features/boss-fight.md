# Boss fight

## Rules

- Scanning a POI's QR code opens a fight round at that POI, or joins the round forming there.
- After the first scan, other players have 10 to 15 seconds to join. Then the round starts.
- A round has at most 5 players.
- A player who scans while a round is running sees that a fight is in progress. There is no queue.
- A round lasts 1 minute.
- Each player fights the boss on their own, so the round is a race to kill it first.
- Each boss has a set amount of health.
- The player gets a rapid stream of questions, each with candidate answers.
- Questions allow only a few seconds, to limit cheating and LLM use.
- Each boss draws from a large question pool.
- The server checks every answer. This is a hard requirement.
- A correct answer damages the boss.
- Chained correct answers add stacks, which cause critical hits of set values.
- A wrong answer damages the player heavily.
- Not answering also damages the player, but less.
- Only one player per round can win: the one who kills the boss fastest. Who takes the flag is described in [flags and scoring](flags-and-scoring.md).
- If nobody kills the boss within the minute, nobody earns points and the flag does not change hands.
- A player whose health runs out dies and loses points.
- After a fight, won or lost, the player cannot fight at that POI for 15 minutes. Other POIs stay open.
- The current flag holder cannot fight that boss until someone else captures the flag.

## Open questions

- Do all players in a round get the same questions in the same order? Different questions could make the race unfair.
- How much health do players have, and what are the damage and crit values?
- Does a wrong answer or a timeout reset the stacks?
