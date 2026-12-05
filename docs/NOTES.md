# Notes

## I2: admin and clock test plan with the real backend

Run once BE8 (clock), BE11 (admin API) and BE12 (`GET /api/display`, which the Game tab reads) are on `main`, with `ADMIN_PASSWORD` set. Keep a phone with the player app and the venue display open beside the admin panel.

1. **Login.** A wrong password says so; `too_many_requests` after a few tries; the right one opens the panel. Without `ADMIN_PASSWORD` the panel says the admin API is off.
2. **Start.** Not started → Start: the Game tab shows Running and the next flag reset; a phone can now fight.
3. **Pause.** During a fight → Pause: the fight ends as cancelled on the phone (no points, no cooldown), the display shows the pause, scans answer "paused", and no passive points are earned while paused.
4. **Resume.** All flags are gone and all cooldowns cleared on phones and the map; points are unchanged.
5. **Reset map.** While running: flags and cooldowns cleared, points kept, running fights cancelled. Check whether the flag reset clock restarts (open question for BE8).
6. **Flag reset.** Set "Flag reset every" to 0.25 h, save, and wait: flags and cooldowns clear by themselves at the time the Game tab showed.
7. **Time of peace.** Schedule one 10 minutes ahead: fights stop being offered `Fight cutoff` minutes before it, it pauses on time, the display counts down, and it resumes on its own like a manual resume.
8. **Game end.** Schedule it a few minutes ahead: the cutoff applies, then the game is Ended everywhere.
9. **Every setting takes effect** (new rounds only; running rounds keep theirs): join window and question time on a phone, cooldown after a fight, QR refresh on a tablet, health, damage, crits and escalation in a fight, capture and death points, passive rate, floor and decay on the leaderboard, boss health per boss.
10. **POIs.** Add one with a boss and pair a tablet with its code; move it on the map (display follows); change its boss while a round runs there (`poi_busy`); delete it.
11. **Pools.** Replace a pool with a broken file (the panel lists the problems before sending) and a good one; the next round uses the new questions.
12. **Prizes and stats.** Prize winners follow who held each place longest; live stats count fights and captures per POI.
13. **Wipe.** Type WIPE: players, points and history are gone; settings, POIs, pools and tablets stay; the game is Not started.
