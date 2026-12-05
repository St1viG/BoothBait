# Boss fight

## Rules

- Scanning a POI's QR code starts a fight with that POI's boss.
- Each boss has a set amount of health.
- The player gets a rapid stream of questions, each with candidate answers.
- Questions allow only a few seconds, to limit cheating and LLM use.
- Each boss draws from a large question pool.
- The server checks every answer. This is a hard requirement.
- A correct answer damages the boss.
- Chained correct answers add stacks, which cause critical hits of set values.
- A wrong answer damages the player heavily.
- Not answering also damages the player, but less.
- Killing the boss captures the flag and awards a fixed number of points.
- Losing costs the player some points, and they die.
- After winning or losing, the player cannot fight that boss again for 15 minutes.
- The current flag holder cannot fight that boss until someone else captures the flag.

## Squad fights

- One player starts a fight and others can join it.
- Boss health scales with squad size.
- A player who dies during the fight loses points.
- If the squad wins, each player gets a share of the win points proportional to the damage they dealt.
- The player who contributed the most captures the flag.

## Open questions

- By how much does boss health grow per squad member?
- Until when can others join a running fight?
- Do squad members all get the same question at the same time?
- Does a player who died still get a share if the squad wins?
- Can the flag holder join a squad fight against their own flag?
- Can two separate fights run at one POI, or must a second player join the first?
- Is the 15 minute cooldown per boss or across all bosses?
- How much health do players have, and what are the damage and crit values?
- Does a wrong answer or a timeout reset the stacks?
