# Notes

## I3: venue display test plan for real fights

Run once BE1, BE3, BE6, BE9 and BE12 are on `main`, on the screen the booth will use.

1. **Setup.** Open `<PUBLIC_URL>/display` on the venue screen and click once to go full screen. The cursor hides after 3 seconds; the screen should not sleep for an hour (Wake Lock; check the TV's own power settings too).
2. **Empty game.** Before the start: the status line says the game starts soon, the live fight says "No fight right now", and every POI from the admin panel is on the map at its position.
3. **One solo fight.** A phone scans a POI: the map pin turns to an hourglass, the live fight shows "Starts in …", then the boss, the player's health bars and each question as it comes. A correct answer plays a hit, three in a row a crit; a wrong one plays damage.
4. **The end.** The kill shows "… killed the boss in … s!" for 8 seconds, the feed shows the capture, the map shows the holder, and the leaderboard moves.
5. **Several fights.** Two fights at once: the display streams the one with more players still in. Check `featuredRoundId` from BE12 wins over that if the server sets it.
6. **Group fight.** Five players at one POI: all five fit in the live fight on 1080p.
7. **Pause and time of peace.** Pause from the admin panel: the status line turns yellow, the fight shows how it was cancelled. A scheduled time of peace counts down.
8. **Connection.** Pull the network cable for 30 seconds: the status bar says "reconnecting…", and after the cable is back the display shows the current state, not the old one.
9. **Sizes.** Repeat steps 3 and 4 on a laptop (1280x720) and, if there is one, a 4K screen; nothing may be cut off or need scrolling.
10. **Feed of a long event.** After an hour, the feed still shows the newest events at the top, and the times read "… min ago".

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
