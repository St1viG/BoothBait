# Boss fight

## Joining a round

- Scanning a POI's QR code opens a fight round at that POI, or joins the round forming there.
- After the first scan, other players have 15 seconds to join. Then the round starts.
- Nobody else has to join. If the first player is still alone when the 15 seconds run out, the round starts as a solo fight.
- A round has at most 5 players. If more than one player is in it, it is a group fight.
- A player who scans while a round is running sees that a fight is in progress. There is no queue.

## Fighting

- A round has no time limit. It lasts until the boss is killed or every player in it has died.
- Each player fights the boss 1 on 1, with their own copy of the boss. In a group fight the round is a race to kill it first.
- Each boss has a set amount of health.
- The player gets a rapid stream of questions, each with candidate answers.
- Questions allow only a few seconds, to limit cheating and LLM use.
- Each boss draws from a large question pool.
- The server checks every answer. This is a hard requirement.
- A correct answer damages the boss.
- Chained correct answers add stacks, which cause critical hits of set values.
- A wrong answer costs the player health, heavily.
- Not answering also costs the player health, but less.
- Losing health never costs points by itself.
- A player whose health runs out is killed by the boss, is out of the round and loses points. Dying is the only way to lose points.

## Outcome

### Solo fight

- Killing the boss wins the fight. Whether the player captures the flag and earns points is described in [flags and scoring](flags-and-scoring.md).
- If the boss kills the player, the player loses the fight and loses points. The score can go below zero.

### Group fight

- The first player to kill the boss wins the round. The round ends for everyone at that moment.
- A player the boss kills before that loses points, as in a solo fight.
- Every other player who is still alive when the boss falls loses automatically and gets 0 points. They do not lose points.
- Whether the winner captures the flag and earns points is described in [flags and scoring](flags-and-scoring.md).
- If the boss kills every player, they all lose points and the flag does not change hands.

## After a fight

- After a fight, won or lost, the player cannot fight at that POI for 15 minutes. Other POIs stay open.
- The current flag holder cannot fight that boss until someone else captures the flag.
- A pause or a flag reset clears all fight cooldowns. See [flags and scoring](flags-and-scoring.md).

## Open questions

- Do all players in a round get the same questions in the same order? Different questions could make the race unfair.
- How much health do players have, and what are the damage and crit values?
- Does a wrong answer or an unanswered question reset the stacks?
- How is "first" measured: server time from round start to the killing answer? What if two kills arrive at the same moment?
- Can a player be in rounds at two POIs at the same time?
