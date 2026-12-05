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
