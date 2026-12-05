# Boss fight

## Joining a round

- Scanning a POI's QR code opens a fight round at that POI, or joins the round forming there.
- After the first scan, other players have 15 seconds to join. Then the round starts.
- Nobody else has to join. If the first player is still alone when the 15 seconds run out, the round starts as a solo fight.
- A round has at most 5 players. If more than one player is in it, it is a group fight.
- There is no queue. A player who scans while a round is running, or while a forming round is already full, is told that a round is in progress and must wait for it to end.
- A player can be in only one fight at a time.
- A player who leaves during the 15 seconds, before the round starts, loses nothing and starts no cooldown.

## When a scan is refused

- A player who is not registered and scans a POI away from our booth is told to go to our booth and scan there, to create an account and play their first fight. See [flags and scoring](flags-and-scoring.md).
- A player on cooldown for that POI sees a clock counting down the time left on their cooldown for that boss.
- The current flag holder is told that the flag is already theirs and that they cannot join the fight.
- While the game is paused, nobody can start or join a fight.
- In the last minutes before a scheduled time of peace or the scheduled end of the game, nobody can start or join a fight. The length of this cutoff is set in the admin panel, 3 minutes by default. The 2 hour flag reset has no cutoff.
- A player who is already in a fight cannot start or join one at another POI.

## Fighting

- A round has no time limit. Each player fights until their boss or they themselves run out of health, or until they leave.
- Each player fights the boss 1 on 1, with their own copy of the boss. In a group fight the round is a race to kill it first.
- All players in a round get the same questions in the same order, so the race is fair.
- Each player moves through that sequence at their own pace: the next question comes as soon as the current one is answered or runs out of time.
- A player's time is the time it took them to kill the boss, measured by the server from the start of the round to their killing answer. "First" in a group fight and "faster" than a flag holder both use this time.
- Each boss has a set amount of health.
- The player gets a rapid stream of questions, each with candidate answers.
- Questions allow only a few seconds, to limit cheating and LLM use.
- The longer a round runs, the harder the questions get, and the more damage they deal both to the boss and to the player. This keeps rounds short. Difficulty rises with the question's number in the sequence, and damage with the time since the round started.
- Each boss draws from a large question pool.
- The server checks every answer. This is a hard requirement.
- After answering, a player learns whether they were right, never which choice was.
- A correct answer damages the boss.
- Chained correct answers add stacks, which cause critical hits of set values. A wrong or missed answer resets the stacks to zero.
- A wrong answer costs the player health, heavily.
- Not answering also costs the player health, but less.
- Questions never pause. If a player's connection drops, the questions keep coming and every one they miss costs health, so a long drop can kill them.
- Losing health never costs points by itself.
- A player whose health runs out is killed by the boss, is out of the round and loses points.
- A player can leave the fight at any time, but leaving a running round costs the same points as dying. Otherwise a player could leave whenever their health got low and never lose points.
- Dying and leaving are the only ways to lose points.

## Outcome

### Solo fight

- Killing the boss wins the fight. Whether the player captures the flag and earns points is described in [flags and scoring](flags-and-scoring.md).
- If the boss kills the player, the player loses the fight and loses points. The score can go below zero.

### Group fight

- The first player to kill their boss wins the round. The round ends for everyone at that moment.
- If two players kill their boss with the same time, the one whose answer the server handles first wins.
- A player the boss kills before that loses points, as in a solo fight.
- Every other player who is still in the round when the first boss falls loses automatically and gets 0 points. They do not lose points.
- Whether the winner captures the flag and earns points is described in [flags and scoring](flags-and-scoring.md).
- If every player dies or leaves before anyone kills their boss, the round ends, nobody earns points and the flag does not change hands. Those who died or left lose points.

### Cancelled fight

- A fight that is still running when the game is paused (by hand or by a time of peace), when the flags reset, or when the game ends, is cancelled at once.
- Nobody in a cancelled fight gains or loses points, and no cooldown starts.
- A fight that is forming or running when the server restarts is forgotten: nobody in it gains or loses points, and no cooldown starts.

## After a fight

- A player's cooldown starts as soon as they are out of the round: when they win, die or leave, or when the round ends for them because someone else won.
- During the cooldown, which lasts 15 minutes, the player cannot fight at that POI. Other POIs stay open.
- The current flag holder cannot fight that boss until someone else captures the flag.
- A pause or a flag reset clears all fight cooldowns. See [flags and scoring](flags-and-scoring.md).

## Open questions

- The health, damage, crit and escalation defaults in `backend/internal/model/config.go` are placeholders. What are the final values?
