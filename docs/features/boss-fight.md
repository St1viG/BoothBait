# Boss fight

## Rules

- Scanning a POI's QR code opens a fight round at that POI, or joins the round forming there.
- After the first scan, other players have 10 to 15 seconds to join. Then the round starts.
- A round lasts 1 minute.
- Each boss has a set amount of health.
- The player gets a rapid stream of questions, each with candidate answers.
- Questions allow only a few seconds, to limit cheating and LLM use.
- Each boss draws from a large question pool.
- The server checks every answer. This is a hard requirement.
- A correct answer damages the boss.
- Chained correct answers add stacks, which cause critical hits of set values.
- A wrong answer damages the player heavily.
- Not answering also damages the player, but less.
- Killing the boss within the round wins the fight and awards a fixed number of points. Who takes the flag is described in [flags and scoring](flags-and-scoring.md).
- A player whose health runs out dies and loses points.
- After a fight, won or lost, the player cannot fight at that POI for 15 minutes. Other POIs stay open.
- The current flag holder cannot fight that boss until someone else captures the flag.

## Squad fights

- A fight that others join during the join window is a squad fight.
- Boss health scales with squad size.
- A player who dies during the fight loses points.
- If the squad wins, each player gets a share of the win points proportional to the damage they dealt.
- The player who dealt the most damage captures the flag.

## Open questions

- What happens if the boss is still alive when the minute runs out? Is it a loss, and does the player die?
- What does a player see who scans while a round is already running at that POI: a queue, or a wait for the next round?
- By how much does boss health grow per squad member?
- Do squad members all get the same question at the same time?
- Does a player who died still get a share if the squad wins?
- How much health do players have, and what are the damage and crit values?
- Does a wrong answer or a timeout reset the stacks?
