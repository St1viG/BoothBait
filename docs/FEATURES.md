# Features

A capture-the-flag game played around the venue. Players register at our booth, walk to a point of interest (POI), scan its QR code and fight that POI's JetBrains boss in a fast quiz. Winning captures the flag, if the winner is also faster than the current holder.

Check a box once the feature works end to end. Add `(in progress)` after one that someone is building. Rules and open questions are in the linked files.

## Players and POIs ([flags and scoring](features/flags-and-scoring.md))

- [x] Registration from its own QR code with a username, an email and consent, with no fight (tested against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [x] Unregistered players who scan a spot are asked to register, and led to the form (tested against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [x] A player without an email is asked for one after the first fight, with consent to store it (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [x] POIs around the venue, in addition to our booth (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [x] Tablet at each POI with a QR code that refreshes every few seconds (the tablet pairs, draws the QR and the QR rotates, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [x] The in-app scanner reads a fixed code printed without a web address (not yet scanned from a print)
- [x] Server setting `STATIC_QR`: fixed spot codes that can be printed, for a demo (tested on the server; no print scanned yet)
- [x] Four printed stones, `spot-1` to `spot-4`, whose codes are written into the server: Twin Dragons (IntelliJ IDEA), Storm Wizard (WebStorm), CLion and PyCharm. They work with any `QR_SECRET` and without `STATIC_QR`; a new server seeds their four spots (no print scanned yet)
- [x] Scanning the code starts a fight at that POI, or joins the one forming there (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [x] Scanner inside the player app, as an alternative to the phone's camera app: opened from the Hub, the Dungeons, the Camp, a refused scan or a failed link (proved in a browser against the mock with a canvas for a camera; not yet tried on a phone)
- [x] Game state kept on the server, with a local copy on the phone to recover from short connection drops (the server restarts on the same database and the player stays signed in with score and flag, and a dropped connection recovers, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)

## Boss fight ([details](features/boss-fight.md))

- [x] Bosses with their own health (a fight is won and lost, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [ ] Rounds with no time limit, lasting until a boss is killed or every player is dead or gone (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Questions get harder and deal more damage to both sides the longer a round runs (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [x] Join window of 15 seconds after the first player scans; the round starts solo if nobody joins (the window runs and the fight starts, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [x] Stream of timed multiple-choice questions, a few seconds each, that never pause, even on a connection drop (questions arrive and are answered in a fight, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [x] Large question pool per boss: 200 questions (120 easy, 60 medium, 20 hard), about 80% on the language and 20% on IDE features, short enough to answer in a few seconds. Not yet played through by a person to find ambiguous questions
- [x] Server-side answer checking (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] After answering, a player learns whether they were right, never which choice was (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [x] Correct answers damage the boss (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] Answer chains build stacks that cause critical hits (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Wrong and missed answers cost the player health, not points (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [x] Death, which takes the player out of the round and costs points (the score never goes below zero) (a player dies on purpose and sees the result, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [ ] Same questions in the same order for every player in a round (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Each player moves through the questions at their own pace (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] A wrong or missed answer resets the stacks (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] One fight at a time per player (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] No new fights in the last minutes before a scheduled time of peace or game end (in progress): game clock ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Fights running at a pause, flag reset or game end are cancelled, with no points or cooldown (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Fight time measured by the server from round start to the killing answer (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Group fight ends at the first kill; players still in it get 0 points (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Leaving a fight at any time, for the same point loss as death and a cooldown (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [x] Leaving during the join window costs nothing (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] 15 minute cooldown per POI, starting when the player is out of the round, while other POIs stay open (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Rounds of up to 5 players, each fighting the boss 1 on 1; in a group fight they race to kill it first (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Players who scan during a running round, or when a forming round is full, are told to wait (no queue) (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Players on cooldown see a countdown; flag holders are told the flag is theirs (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end

## Flags and scoring ([details](features/flags-and-scoring.md))

- [x] The player who kills the boss (first, in a group fight) captures the flag, if also faster than the current holder (the capture shows in the profile, on the tablet and the display, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [ ] No capture if nobody kills the boss (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [x] Capturing a flag awards fixed points (server side checked end to end by `backend/cmd/server/wired_test.go`; not yet tried on a phone)
- [ ] Owned flags earn passive points that decay to a floor (in progress)
- [ ] Flag holder cannot fight for their own flag (in progress): round logic ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] All flags and cooldowns reset every 2 hours, keeping player points (in progress): game clock ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Hot zones that adjust rewards by flag popularity (experimental)

## Venue display and admin ([details](features/display-and-admin.md))

- [ ] Leaderboard, map, live stats and event messages on JetBrains screens (leaderboard order and feed events are proved on the display, the map and the stats are not, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [x] Live view of an active fight (the display shows the running fight, proved in a real browser against the real server by `frontend/e2e-real/`; not yet tried on a phone)
- [ ] DungeonMaster admin panel that configures the whole game (in progress): page at `/admin`, built against a mock, the backend is wired; not yet checked end to end
- [x] The admin places a spot by tapping the map and writes a hint for finding it (checked in a headless browser on the mock)
- [x] One-click start, pause and reset (start checked end to end by `backend/cmd/server/wired_test.go`; pause and reset by the admin API tests; the buttons are not clicked through yet)
- [x] Admin panel protected by a shared password (the API side: login with the right and a wrong password, checked by a real run and `wired_test.go`; the login form is not clicked through yet)
- [ ] Two resets: reset map (keeps points) and wipe game (in progress): wipe needs the word WIPE typed
- [ ] No fights and no passive points during a pause (in progress): game clock ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Resuming after a pause removes all flags and clears cooldowns, keeping points (in progress): game clock ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Time of peace, scheduled in advance, which works the same as a pause (in progress): game clock ready, served by the running server and covered by its package tests; not yet checked end to end
- [ ] Live stats in the admin panel: players, fights and captures per POI (in progress): refreshed every 5 s
- [ ] Prizes for the players who held each leaderboard place the longest

## Bosses

Organizers pick the active bosses in the admin panel, so the more bosses are ready, the more they can choose from. The list below is a starting set, not a limit.

- [ ] CLion
- [ ] RustRover (left out for now, may come back; its questions are in `backend/data/questions/shelved/`)
- [ ] PyCharm
- [ ] IntelliJ IDEA
- [ ] WebStorm

## Trying the game

- [x] Test mode on the dev server (`?test=1`): fight any boss from a menu as often as wanted, with no sign-up, QR code, cooldown or email prompt. It runs in the browser on the mock server, never against the real game

## Online demo (`online` branch)

The game playable from anywhere, as a portfolio piece: the frontend on Vercel, the API on a server. See "Online demo" in [DEPLOY.md](DEPLOY.md).

- [x] Frontend and API on two hosts: the page reads the API's address from `VITE_API_URL`, and the server allows the origin of `PUBLIC_URL` (CORS and the WebSocket). Checked by `backend/internal/api/cors_test.go`, by `frontend/src/api/endpoint.test.ts`, and by `deploy/smoke.sh` against a local server. Not yet deployed
- [x] API-only stack for the server (`deploy/docker-compose.api.yml`, `deploy/Caddyfile.api`) and the Vercel settings (`frontend/vercel.json`). Compose config validated, not yet run on a server
- [x] Online mode (`GAME_MODE=online` and `VITE_GAME_MODE=online`; the venue game stays the default). Proved in a real browser against the real server, across origins, by `frontend/e2e-real/online.e2e.ts`; the UI also by `frontend/e2e/online.e2e.ts` on the mock:
  - a Fight, Claim or Steal button on each spot of the Hub and the Dungeons starts the fight (`POST /api/pois/{poiId}/fight`), with the same rules as a scan
  - registration with a name alone, and never an email prompt
  - no scanner anywhere, and the words of every screen say tap instead of scan
  - the game starts by itself, with short join windows and cooldowns and flags kept a day on a new database
  - a note on the title menu that the game is not an official JetBrains product
- [x] Save the account with Google (`GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`), and sign in with it on another device, while the others stay signed in. Only the Google account's id is kept. The server side is checked end to end with a stand-in for Google by `backend/cmd/server/online_test.go`, including a restart. The UI is checked on the mock's stand-in button by `frontend/e2e/online.e2e.ts`. Not yet tried with a real Google client:
  - an offer to save after the first fight, and a card in the Camp
  - "Played before?" on the register screen
  - a Google account that already saves another player is offered as a sign-in instead
  - a privacy page at `/privacy.html`
- [x] Vercel Web Analytics: page views in the online demo's production build only, sent without the query string (a scan link carries the spot's code). Checked by `frontend/src/lib/analytics.test.ts`. Turned on in the Vercel project

## Building with JetBrains Air

- [ ] Development done with several Air agents, with Claude as the runner
- [ ] Agent work logged in `docs/AIR_LOG.md` for the demo

## Look and feel

- [x] Title menu as the home screen of the player app, from a design mockup: START hanging from a beam, How to play, Leaderboard and a sound button; the profile is reached from the Hub and the Camp (checked in headless browsers at phone sizes; not yet tried on a phone)
- [x] Hub behind the doors, from the design export: your score, rank and flags, a drawn map with each spot's flag and holder, a "+N" rising beside a flag whenever its holder scores (the capture, then the passive points every 10 s), an hourglass counting down to the next flag reset, the chosen spot with the way to scan it, the leaders, the venue's latest news (red when a flag is stolen from you), and shortcuts to the Dungeons, the scanner and the Camp (checked in headless Chromium at phone sizes; not yet tried on a phone)
- [x] A boss the player has not fought yet is sealed: a black silhouette on the Hub and the Dungeons, under the spot's own name, until the first fight with it
- [x] Each boss has an icon, its head alone, and a silhouette of it, ready as images (not shown on a screen yet)
- [x] Dungeons page (`/dungeons`): every spot as a row with its boss or seal, its holder, its hint and what the player can do there ("Yours", Steal, Claim, the cooldown); a row opens the venue map at `/map?spot=` with the compass pointing there
- [x] Camp page (`/camp`), from the design export: the player's rank, and tabs for the whole leaderboard (`/leaderboard`), their stats with their flags, cooldowns and email (`/profile`), and a trophy shelf of the bosses they slew; "Flex" draws a trophy card to save or share (checked in headless Chromium at phone sizes; sharing not yet tried on a phone)
- [x] Player stats on the server, in every profile: wins per boss, bosses fought, flags captured and lost, answers right of all answered, best streak. Saved across restarts, kept by flag resets, cleared with the score
- [x] The Hub's drawn map is the demo's own: four realms (storm, lava, green with the great snake, dark mountains) and the lake hut, with a flag and a sealed boss silhouette in each room (checked in headless Chromium at phone size; not yet tried on a phone)
- [x] START on the title menu opens the dungeon's doors, walks in and fades into the Hub, after the updated mockup; players who asked for reduced motion go straight there (checked in headless Chromium at phone size; not yet tried on a phone)
- [x] "Flag captured" page after a capture, from a design mockup: the fallen boss, the fight's numbers, and buttons to the leaderboard and the Hub (checked in headless browsers at phone sizes; not yet tried on a phone)
- [x] A page of its own after the boss kills the player: the boss that won, still attacking, over the cave turned red, five empty hearts, the points lost, the score and the wait at that spot, and buttons to the leaderboard and the Hub (checked in headless browsers at phone sizes; not yet tried on a phone)
- [x] Venue map on the phone, behind START: every spot with its hint, boss and flag, and where the player last scanned (checked in headless browsers on the mock; not yet tried on a phone)
- [ ] Compass arrow on that map, from the last scanned spot to a chosen one (in progress): built and checked in a headless browser with made-up compass readings; needs the map's heading in `venue.json` and a try on real phones
- [ ] Picture of the venue behind the pins: the app draws `public/assets/maps/venue.png`, which is not made yet
- [ ] Art style (to be made later; placeholders until then)
- [ ] Sprites and animations for bosses, players and flags (in progress): packer ready. Boss art: IntelliJ IDEA's twin dragons (idle, hurt, fire and laser attacks, death), CLion's three headed lion (idle, stomp and scream, a hit reaction for each head, death), the Storm Wizard for WebStorm (idle, lightning attack, hurt, death) and PyCharm's cobra (idle, bite and venom spit, hurt, death). Players and flags are placeholders. Deaths show only on the venue display. The Storm Wizard's attack darkens, flashes and shakes the phone screen, and the cobra's bite and spit cover it for a moment; none of this with reduced motion
- [x] The boss speaks in a speech bubble on the phone fight screen, in its own voice and the language of its product (C++ for CLion, Python for PyCharm, JavaScript for the Storm Wizard, Java for the twin dragons): a greeting while the first question is open, a taunt at each wrong or missed answer, a threat when the player is on their last heart, and a cry when a right answer brings the boss under 30% and under 10% of its health. Lines are in `frontend/src/lib/taunts.ts`; a boss without lines gets plain ones. The twin dragons take turns: the orange fire dragon's bubble stands on the left, the purple storm dragon's on the right, each line having its speaker. At a wrong or missed answer the dragon whose attack plays is the one that speaks (fire on the left, the purple laser on the right); the other bosses' bubbles stand on a random side. The venue display has no bubbles
- [x] When PyCharm's cobra spits its venom (every second miss) it shouts "HAWK TUAH!" in a shout bubble in place of the usual taunt, with a made "hawk" and "tuah" sound (`spit` in `frontend/src/lib/sound.ts`, no recorded clip: nothing licensed fits). Not yet listened to on a phone
- [x] The boss attacks on the phone fight screen when the player answers wrong or too late; a boss with two attacks takes turns. The venue display does not play attacks
- [x] Particle effects in the player app: hit and crit on the boss, stack and damage on the player, death and capture on the result; none with reduced motion
- [x] Motion across the app (`frontend/src/assets/ui/motion.css`): screens fade in, lists and the result page fill in row by row, cards and dialogs pop open, errors shake once, buttons and fields answer a touch, and scores count up (the points on a result, the Hub's score); none with reduced motion. Checked in the e2e suite; not yet watched on a phone
- [x] Sound effects in the player app: correct, wrong, crit, boss hit, death, victory, countdown ticks, and a door creak when a fight begins. Recorded CC0 clips (Kenney, from the `combat-sounds` set, about 520 kB in `public/assets/audio/sfx/`) load after the first tap; until a clip has loaded, or if it fails, the sound is made with the Web Audio API instead; a sound button on the join, battle and result screens, saved as `bb.sound`
- [x] Background music in the player app: Mixkit's "Karma" (`public/assets/audio/music/karma.mp3`, 1.6 MB) loops quietly from the first tap, under the effects, follows the sound button and pauses while the page is hidden; not on the booth, display, tablet or admin pages
- [x] A short vibration on a wrong answer and on death, where the phone allows it
- [x] Fight screen after the team's design mockup: the boss in a cave with its name written on its ten segment health bar, a row with the player's health as five hearts, the timer and the question number, then the question with the answers two to a row. The boss is nearly as wide as the screen; the sound and leave buttons and the line about the last answer sit in the bottom of the boss area. WebStorm is the Storm Wizard and IntelliJ IDEA the Twin Dragons; the other bosses use the same screen under their product name. The player's own character is not drawn
- [x] Game UI: the wood and parchment look of the seven "wood" design exports on every screen of the player app (title, Hub, Dungeons, venue map, scanner, join and refused scans, fight, results, Camp, How to play); the tablet, display and admin keep the placeholder look
- [x] JetBrains logos as ink stamps on the paper and engravings on the wood: the company's mark on the title, a boss's product tile in the fight's health plank, stamped on the result pages and the Dungeons rows of bosses met, and inlaid on the Camp's trophy mounts; not on the Flex card or the unmet bosses
- [ ] Booth screen at `/booth` for a landscape TV, as an arcade game over the wood wall (in progress): JetBrains' own logo on a white plate in the top left, the name "Booth Crawler" between the bosses' heads, dark HUD panels in gold frames, pixel type, rising sparks; a QR code to the player app's registration page (`/register`, which leads to the Hub) in a scanner's sights with three steps to join, the drawn map with each boss, its flag, holder and running fight, a "+N" rising beside a flag whenever its holder scores (the mock pays passive points too), the flag reset and the latest news, a high-score table of the top six, where a new player shows as soon as they register, with each player's colour and a bar against the leader, and under it a battle log of the fights blow by blow (hits, critical hits, blows taken, bosses beaten, deaths and flags), newest on top. Motion stops for those who ask for less. Needs no token, like the display; `?url=` sets what the code opens when the screen is reached through another address than the players', and `?mock=1` runs it without the backend (checked in headless Chromium at 1080p and 720p on the mock; not yet tried on the TV)
- [x] "Reset cooldowns" button on the booth screen, for tests and the demo: every player may fight every boss again at once, and flags, points and the fights that are on stay. It needs no password, as the team chose, so anyone who reaches the server can call `POST /api/demo/reset-cooldowns` (tried against a local server; not yet on the TV)

## Ideas (not decided)


## Open questions

- Which bosses ship ready for the event, and how many?
