# BoothBait

<p align="center">
  <img src="frontend/public/assets/sprites/bosses/intellij-idea/icon.png" width="88" alt="Twin Dragons">
  <img src="frontend/public/assets/sprites/bosses/webstorm/icon.png" width="88" alt="Storm Wizard">
  <img src="frontend/public/assets/sprites/bosses/clion/icon.png" width="88" alt="CLion lion">
  <img src="frontend/public/assets/sprites/bosses/pycharm/icon.png" width="88" alt="PyCharm cobra">
</p>

**A capture-the-flag dungeon crawl played around a real venue.** Players walk to points of interest, scan a QR code, and fight that spot's JetBrains product boss in a fast quiz on their phone. Kill the boss faster than the current holder and the flag is yours, until someone faster takes it.

Built for a JetBrains hackathon by three people and many agents in parallel: a Go server, a React + TypeScript app, and pixel art packed into sprite sheets.

- [How it plays](#how-it-plays)
- [The bosses](#the-bosses)
- [Mechanics](#mechanics)
- [App pages](#app-pages)
- [Architecture](#architecture)
- [Running it](#running-it)
- [Repository layout](#repository-layout)
- [Documentation map](#documentation-map)

---

## How it plays

1. **Register.** A player scans the registration code at our booth (or the booth screen) and picks a username and an email.
2. **Explore.** The Hub shows a drawn map of the dungeon: each spot's boss (sealed as a black silhouette until met), its flag, its holder and a hint for finding it.
3. **Scan.** At a spot, the player scans its code with the in-app scanner or the phone's camera. That opens a round, or joins the one forming there.
4. **Fight.** After a 15 second join window, everyone in the round gets the same stream of timed multiple-choice questions. Right answers hurt the boss, chains of them crit, wrong or missed answers hurt the player.
5. **Capture.** The first player to kill the boss wins. If there is no holder, or the winner was faster than the holder's time, the flag changes hands and points are awarded.
6. **Hold.** Flags earn passive points while held. Every 2 hours all flags reset, so the map is always up for grabs.

```mermaid
flowchart LR
    A([Scan the registration code]) --> B[Register: name, email, consent]
    B --> C[Title menu]
    C -->|START, the doors open| D[Hub: map, flags, news]
    D --> E[Dungeons list / venue map with compass]
    E --> F[Walk to the spot]
    F --> G[Scan the spot's code]
    G -->|refused| H[Told why: cooldown, holder, paused...]
    H --> D
    G -->|joined| I[Join window, 15 s]
    I --> J[Boss fight]
    J -->|boss killed| K[Flag captured page]
    J -->|player killed or left| L[Defeat page]
    J -->|someone else won first| M[Beaten, 0 points]
    K --> D
    L --> D
    M --> D
```

---

## The bosses

Each spot hosts one JetBrains product boss. A boss is a question pool plus its art, so the admin panel can put any boss at any spot. The four printed stones (`spot-1` to `spot-4`) are seeded with the bosses below.

| | Boss | Product | Speaks | Hub realm | Moves |
|---|---|---|---|---|---|
| <img src="frontend/public/assets/sprites/bosses/intellij-idea/icon.png" width="56"> | **Twin Dragons** | IntelliJ IDEA | Java | Lava realm, south east | Two dragons in turn: the orange one breathes fire (left), the purple one throws a laser (right). Each speaks from its own side |
| <img src="frontend/public/assets/sprites/bosses/webstorm/icon.png" width="56"> | **Storm Wizard** | WebStorm | JavaScript | Storm realm, north east | Lightning attack that darkens, flashes and shakes the screen |
| <img src="frontend/public/assets/sprites/bosses/clion/icon.png" width="56"> | **CLion** | CLion | C++ | Dark mountains, north west | A three-headed lion: stomp and scream, a hit reaction for each head |
| <img src="frontend/public/assets/sprites/bosses/pycharm/icon.png" width="56"> | **PyCharm** | PyCharm | Python | Green realm, among the bones | A cobra: bite and venom spit, each covering the screen for a moment |
| | RustRover | RustRover | Rust | Lake hut (the booth's spot uses it for now) | Shelved for now. Its 90 questions wait in `backend/data/questions/shelved/` |

**What a boss is made of**

- **Question pool:** 200 questions per boss in `backend/data/questions/<bossId>.json`: 120 easy, 60 medium, 20 hard, about 80% on the language and 20% on IDE features. Short enough to read and answer in a few seconds on a phone. The format is in [`backend/data/questions/README.md`](backend/data/questions/README.md).
- **Sprite sheet:** `idle`, `attack`, `hurt` and `death`, plus `special` for a second attack, `hurt...` variants and full-screen `...fx` overlays. Generated from `art/frames/` by the sprite packer ([`art/README.md`](art/README.md)).
- **Icons:** the head alone (`icon.png`), and a black silhouette with a violet edge (`icon-dark.png`) for a boss the player has not fought yet.
- **Voice:** lines in [`frontend/src/lib/taunts.ts`](frontend/src/lib/taunts.ts), in the language of its product: a greeting at the first question, a taunt on every mistake, a threat when the player is on their last heart, and a cry when the boss falls under 30% and 10% health.

> *"Segmentation fault! That is YOUR core, not mine."* — CLion
> *"Sssso. Another challenger. Mind your indentation."* — PyCharm
> *"Mortal! My node_modules is heavier than your hopes."* — Storm Wizard
> *"Prepare to be indexed. It will take a while."* — Twin Dragons

A new boss needs only a question file with a new id; art and lines are optional, and a boss without them falls back to its product name and plain taunts.

---

## Mechanics

The full rules are in [`docs/features/`](docs/features/). Every number below is a default from `DefaultConfig()` in [`backend/internal/model/config.go`](backend/internal/model/config.go), and every one of them can be changed in the admin panel. A running round keeps the settings it started with.

### Scanning a spot

The server decides what a scan does. The first rule that applies wins:

```mermaid
flowchart TD
    S([POST /api/scan]) --> T{Has a token?}
    T -->|no, booth code| R1[register]
    T -->|no, other spot| R2[go_to_booth]
    T -->|yes| A{Already in a round?}
    A -->|here| J1[joined]
    A -->|elsewhere| AF[already_fighting]
    A -->|no| G{Game state}
    G -->|not started| NS[not_started]
    G -->|paused or time of peace| P[paused]
    G -->|over| E[ended]
    G -->|last 3 min before peace or end| CS[closing_soon]
    G -->|running| B{This spot}
    B -->|no boss| U[unavailable]
    B -->|player holds the flag| H[holder]
    B -->|player on cooldown| C[cooldown + countdown]
    B -->|round running| RR[round_running]
    B -->|forming round has 5| RF[round_full]
    B -->|otherwise| J2[joined: start or join the forming round]
```

There is no queue: a player who is turned away by a running or full round scans again later.

### A round, from scan to result

```mermaid
stateDiagram-v2
    [*] --> forming: first scan
    forming --> forming: others join, up to 5
    forming --> running: 15 s join window ends (solo if nobody joined)
    forming --> [*]: everyone left, no cost
    running --> ended: first boss kill (boss_killed)
    running --> ended: every fighter died or left (no_survivors)
    running --> ended: pause, flag reset, reset map, game end, wipe (cancelled)
    ended --> [*]
```

- Each player fights **their own copy** of the boss, 1 on 1. In a group fight it is a race to the first kill, and the round ends for everyone at that moment.
- Everyone gets **the same questions in the same order**, with the same order of choices, so the race is fair. Each player moves through them at their own pace.
- Questions **never pause**, not even on a dropped connection. Every missed question costs health, so a long drop can kill.
- Fight time is measured by the server, from the round's start to the killing answer. "First" and "faster than the holder" both use it. On a tie, the answer the server handles first wins.
- A server restart forgets forming and running rounds: no points change and no cooldown starts.

```mermaid
sequenceDiagram
    autonumber
    participant P as Phone
    participant S as Server
    participant D as Display
    P->>S: POST /api/scan {code}
    S-->>P: joined, round forming until startsAt
    S-->>D: round.updated (forming)
    Note over S: join window, 15 s
    S-->>P: round.updated (running) + question seq 1
    loop until the boss or the player is dead
        P->>S: POST /api/rounds/{id}/answer {seq, choice}
        S-->>P: answer.result (right or wrong, never which choice)
        S-->>D: answer.result, round.updated (health, stacks)
        S-->>P: next question
    end
    S-->>P: fight.result (won, died, left, beaten)
    S-->>D: flag.captured, feed.event
```

### Combat math

All of it lives in [`backend/internal/boss/combat.go`](backend/internal/boss/combat.go), which keeps no state and reads no clock. The server checks every answer; the phone only learns whether it was right, never which choice was.

| Setting | Default | Effect |
|---|---|---|
| Player health | 100 | Shown as five hearts |
| Boss health | 130 | Per boss overrides possible; shown as a ten-segment bar |
| Question time | 8 s | Then the question counts as missed |
| Correct answer | 15 damage to the boss | Adds one stack |
| Crit tier 1 | 25 damage | From 3 stacks |
| Crit tier 2 | 35 damage | From 6 stacks |
| Wrong answer | 20 damage to the player | Resets stacks |
| Missed answer | 10 damage to the player | Resets stacks |
| Escalation | +25% of base damage per 20 s | To both sides, not compounded |
| Difficulty | Rises every 4 questions | Easy (1) → medium (2) → hard (3), then stays hard |

```mermaid
flowchart LR
    Q[Question resolved] --> O{Outcome}
    O -->|correct| S1[stacks + 1]
    S1 --> T{stacks}
    T -->|0 to 2| D1[15 base]
    T -->|3 to 5| D2[25 base, crit]
    T -->|6 or more| D3[35 base, crit]
    D1 & D2 & D3 --> ESC
    O -->|wrong| W[20 base]
    O -->|missed| M[10 base]
    W & M --> RS[stacks = 0]
    RS --> ESC[base + base x 25% x full 20 s steps since start]
    ESC --> AP[apply, capped at the health left]
```

**Worked example.** A perfect chain in the first 20 seconds deals 15, 15, 25, 25, 25, and the sixth right answer, a tier-2 crit, finishes the boss with the 25 health left. The other way round, five wrong answers or ten misses kill a fresh player. After 40 seconds, both sides hit 50% harder: a wrong answer costs 30, a tier-2 crit deals 52 (fractions are dropped). Long rounds end quickly.

### Flags and points

| Event | Points |
|---|---|
| Capture a flag | +100 |
| Hold a flag | +10 per minute at first, falling by 1 every 5 minutes to a floor of 2 per minute |
| Killed by the boss | −50 |
| Leave a running fight | −50, same as dying, so nobody escapes at low health |
| Leave during the join window | 0 |
| Still fighting when another player wins | 0 |
| Cancelled fight | 0, and no cooldown |

- Killing the boss is the **only** way to capture a flag and the only way to earn points in a fight. If the flag has a holder, the winner must also beat the holder's time, or nothing changes hands.
- Losing health never costs points. Only dying and leaving do, and a score never drops below zero.
- After a fight the player has a **15 minute cooldown** at that spot, while every other spot stays open. The flag holder cannot fight for their own flag.
- Prizes go to the players who held each leaderboard place the longest.

### Game clock

```mermaid
stateDiagram-v2
    [*] --> not_started
    not_started --> running: admin starts
    running --> paused: admin pauses / time of peace begins
    paused --> running: admin resumes / time of peace ends<br/>(all flags removed, cooldowns cleared, points kept)
    running --> ended: schedule.gameEndAt reached
    ended --> running: end moved later or removed
    running --> running: every 2 h flag reset<br/>(flags and cooldowns cleared, points kept)
```

- **Pause and time of peace** work the same: no fights, no passive points, running fights cancelled. A time of peace (overnight, after closing) is scheduled in advance.
- **Cutoff:** no new fights in the last 3 minutes before a time of peace or the game end. The 2 hour flag reset has no cutoff.
- **Reset map** clears flags and cooldowns and keeps points. **Wipe game** also deletes players, points and history, after typing `WIPE`. Settings, spots, pools and tablet pairings survive both.

### Anti-cheat

- **Rotating codes.** Each spot's tablet shows a QR code that changes every 10 seconds, signed with `QR_SECRET`, so a photo of it is useless from across the venue. The server accepts the current and the previous code. For demos, `STATIC_QR=1` fixes them for printing, and the four stones' codes are written into the server.
- **8 seconds a question** is too short to ask an LLM.
- **Server-side truth.** Answers are checked on the server, the right choice is never sent, and the phone's local copy is never trusted for points.

---

## App pages

One Vite build serves every screen. The path decides which app loads ([`frontend/src/main.tsx`](frontend/src/main.tsx)).

```mermaid
flowchart TD
    URL([Path]) --> T{"Which path?"}
    T -->|"/tablet"| TAB[POI tablet]
    T -->|"/display"| DIS[Venue display]
    T -->|"/admin"| ADM[DungeonMaster admin]
    T -->|"/booth"| BOO[Booth screen]
    T -->|"?test=1 on the dev server"| TST[Test mode]
    T -->|anything else| PA[Player app]
    PA --> PS{pickScreen, first match wins}
    PS --> L1[loading / offline]
    PS --> L2[scan-entry: a scanned link to send]
    PS --> L3[result: flag captured, defeat]
    PS --> L4[join countdown / battle]
    PS --> L5[scanner, register]
    PS --> L6[refused scan]
    PS --> L7[email prompt after the first fight]
    PS --> L8[the page the path names]
    PS --> L9[title menu]
```

### Player app (phone)

Every screen is in the wood and parchment look of the team's design mockups, with JetBrains logos stamped as ink on paper and engraved on wood.

| Path | Page | What is on it |
|---|---|---|
| `/` | **Title menu** | START hanging from a beam, How to play, Leaderboard, a sound button. START opens the dungeon doors and walks into the Hub (about 2.7 s, skipped with reduced motion) |
| `/register` | **Registration** | Username, email and consent. Leads to the Hub |
| `/hub` | **Hub** | Score, rank and flags; a drawn map of the four realms and the lake hut with each spot's flag, holder and boss (or seal); an hourglass to the next flag reset; the chosen spot and how to scan it; leaders; venue news, red when a flag is stolen from you |
| `/dungeons` | **Dungeons** | Every spot as a row: its boss or seal, holder, hint, and what you can do there (Yours, Steal, Claim, or the cooldown) |
| `/map?spot=` | **Venue map** | Numbered pins with hints, where you last scanned, and a compass arrow to the chosen spot |
| `/scanner` | **Scanner** | In-app QR scanner that dims the camera outside its ring, so text reads in a bright room |
| `/scan?code=` | **Scan entry** | What a phone camera opens. Sends the code and shows the join countdown or the reason for a refusal |
| (in a round) | **Join** | The 15 second countdown and who is in; the fight's files load meanwhile |
| (in a round) | **Fight** | The boss in a cave with its name on a ten-segment health plank, five hearts, timer and question number, then the question with answers two to a row. Speech bubbles, attacks, screen shake, particles and sound |
| (after a win) | **Flag captured** | The fallen boss, the fight's numbers, buttons to the leaderboard and the Hub |
| (after a death) | **Defeat** | The boss still attacking over a red cave, five empty hearts, points lost, the wait at that spot |
| `/camp`, `/leaderboard`, `/profile` | **Camp** | Your rank and three tabs: the full leaderboard, your stats (wins per boss, flags captured and lost, accuracy, best streak, cooldowns, email), and a trophy shelf of slain bosses. **Flex** draws a trophy card to save or share |
| `/how-to-play` | **How to play** | The rules in short |

Game feel: hit, crit, stack, death and capture particles; recorded CC0 sound effects with a Web Audio fallback; a short vibration on a wrong answer and on death. All motion stops for players who ask for reduced motion.

### Screens around the venue

| Path | Who sees it | What it does |
|---|---|---|
| `/tablet` | A tablet at each spot | Pairs once with a 6 character code from the admin panel, then shows the spot's rotating QR code, its boss, holder and round state |
| `/display` | Big screens around the venue | Leaderboard, map, live stats, a feed ("Ana captured the PyCharm flag at the Library"), and a live view of the busiest running fight. No token |
| `/booth` | The TV at our booth (in progress) | An arcade-style screen: the registration QR code in a scanner's sights with three steps to join, the map with each boss and running fight, a high-score table and a blow-by-blow battle log |
| `/admin` | Booth staff (DungeonMaster) | Password login; start, pause, resume, reset map, wipe; place spots by tapping the map and write hints; assign bosses; edit question pools; every setting above; schedule times of peace and the game end; prizes; live stats per spot |

### Test mode

On the dev server, `?test=1` opens a menu to fight any boss as often as wanted: no sign-up, no QR code, no cooldown, no email prompt. It runs in the browser on the mock server and is left out of production builds, because it reads the question files and their answers.

---

## Architecture

```mermaid
flowchart LR
    subgraph Clients
        PH[Phones<br/>player app]
        TB[Spot tablets<br/>/tablet]
        DS[Venue display<br/>/display, /booth]
        AD[Admin<br/>/admin]
    end
    subgraph Host[One server]
        CA[Caddy<br/>HTTPS, static files]
        BE[Go backend :8080]
        DB[(SQLite<br/>WAL)]
        QP[[Question pools<br/>*.json]]
        BK[Backup<br/>every 10 min]
    end
    PH & TB & DS & AD -->|HTTPS| CA
    CA -->|"/api/*, /health, WebSocket"| BE
    CA -->|everything else| FE[Built frontend]
    BE --> DB
    BE --> QP
    BK --> DB
```

- **Actions over HTTP, updates over WebSocket.** Players act through the HTTP API, so every action has a clear answer or error. The server pushes snapshots and live events on `/api/ws`, one-way. After a reconnect the new snapshot is the truth; nothing is replayed.
- **One source of types.** Every request, response and message is a Go type in `backend/internal/model/`, generated into `frontend/src/types/api.gen.ts`. A test fails if the TypeScript or `docs/API.md` falls behind.
- **Phone clocks are not trusted.** Snapshots carry `serverTime` and messages carry `at`, so countdowns stay right.
- **State survives restarts.** The whole game state is saved to SQLite (pure Go driver, no CGO) within a second of a change. The phone keeps a local copy only to recover from a short drop.

### Backend packages

```mermaid
flowchart TD
    MAIN[cmd/server<br/>wires everything] --> API
    API[internal/api<br/>router, WebSocket hub, auth, rate limits] --> GAME
    API --> PLAYER[internal/player<br/>accounts, tokens, email]
    API --> QR[internal/qr<br/>signed codes, tablet pairing, stones]
    API --> VENUE[internal/venue<br/>spots, bosses, settings]
    GAME[internal/game<br/>rounds, clock, flags, scoring,<br/>leaderboard, feed, stats] --> BOSS[internal/boss<br/>combat math]
    GAME --> QUIZ[internal/quiz<br/>pools, question sequences]
    GAME --> PLAYER
    GAME --> VENUE
    MAIN --> STORE[internal/store<br/>SQLite save and load]
    STORE -.saves.-> GAME & PLAYER & VENUE
    MODEL[internal/model<br/>shared types, config, errors]
```

| Package | Role |
|---|---|
| `cmd/server` | Reads the environment, builds every service, starts the HTTP server, saves on shutdown |
| `cmd/spotcodes` | Prints the links for printed spot codes, for a server with `STATIC_QR` |
| `cmd/loadtest` | Simulated phones against a running server ([`docs/LOAD.md`](docs/LOAD.md)) |
| `internal/api` | HTTP routes, the WebSocket hub, token auth for players, tablets and admins, rate limits |
| `internal/game` | Round lifecycle, the game clock (pause, peace, resets, end), flags, scoring, leaderboard and prize time, the display feed, player stats |
| `internal/boss` | Health, damage, stacks, crits and escalation; pure functions |
| `internal/quiz` | Loads and checks question pools, builds the shared sequence of a round |
| `internal/player` | Registration, hashed tokens, email and consent |
| `internal/qr` | Signed rotating codes, fixed codes, the four stones, tablet pairing |
| `internal/venue` | Spots, their bosses, hints and map positions, settings |
| `internal/store` | Saves and loads the game state in SQLite |
| `internal/model` | Every shared type, `DefaultConfig`, validation, error codes |

### Frontend

| Folder | Role |
|---|---|
| `src/api/` | HTTP and WebSocket clients, and a full mock server (`?mock=1` or `VITE_MOCK=1`) |
| `src/store/` | The game store: snapshots, the active round, the local copy for recovery |
| `src/pages/` | App shell, router and `pickScreen`, which picks the screen from the game state |
| `src/features/` | One folder per screen: `menu`, `hub`, `dungeons`, `map`, `scanner`, `scan`, `register`, `battle`, `result`, `camp`, `profile`, `leaderboard`, `tablet`, `display`, `booth`, `admin`, `test` |
| `src/components/` | UI kit, particles, logos |
| `src/lib/` | Bosses, taunts, sound, shared helpers |
| `public/assets/` | Sprites, backgrounds, maps, particles, audio, fonts, loaded by path |

---

## Running it

**Requirements:** Go 1.27, Node with npm.

```sh
# Backend on :8080
cd backend && go run ./cmd/server

# Frontend on Vite's dev server; forwards /api and /health to the backend
cd frontend && npm install && npm run dev
```

Then open:

- `http://localhost:5173/?test=1` to fight any boss right away, without a backend.
- `http://localhost:5173/?mock=1` for the whole player app on the mock server.
- `http://localhost:5173/admin` to run a real game. The admin API needs `ADMIN_PASSWORD` set for the backend.

| Variable | Meaning |
|---|---|
| `ADDR` | Listen address, `:8080` |
| `PUBLIC_URL` | Start of the links in QR codes, such as `https://play.example.com` |
| `ADMIN_PASSWORD` | Admin panel password. Without it the admin API is off |
| `QR_SECRET` | Signs the QR codes, at least 16 characters. Keep it, or printed codes stop working |
| `STATIC_QR` | `1` fixes all spot codes so they can be printed |
| `GAME_MODE` | `venue` (default) or `online`: the online demo, where a tap on a spot starts a fight and a name alone registers |
| `GOOGLE_CLIENT_ID` | Online demo: the OAuth client id with which players save their accounts with Google. Unset: saving is off |
| `DB_PATH`, `QUESTIONS_DIR` | Default to `data/boothbait.db` and `data/questions` under `backend/` |

The frontend reads three build-time settings for the online demo:

| Variable | Meaning |
|---|---|
| `VITE_API_URL` | The API's origin when the frontend is hosted apart from it, such as `https://boothbait-api.example.com`. Empty: the page's own origin, which the dev server proxies |
| `VITE_GAME_MODE` | `online` builds the online demo: a Fight button on each spot instead of the scanner, and registration with a name alone. Pair it with `GAME_MODE=online` on the server |
| `VITE_GOOGLE_CLIENT_ID` | The same client id as the server's `GOOGLE_CLIENT_ID`, for Google's sign-in button. Unset: no saving, except on the mock, whose stand-in button needs none |

### Checks

```sh
cd backend && gofmt -l . && go vet ./... && go test -count=1 ./...
cd frontend && npm run build && npm run lint && npm test
cd frontend && npm run e2e        # Playwright against the mock
cd frontend && npm run e2e:real   # Playwright against a real backend
```

CI runs the backend checks (with `-race`), the frontend build, lint and unit tests, and the Playwright suite on every pull request.

### Deploying

`deploy/` holds a Docker Compose stack: Caddy (automatic HTTPS), the backend, a one-shot frontend build and a backup container that copies the database every 10 minutes. Phones need HTTPS for the camera, and a scanned link must work on mobile data, so the game runs on one machine with a public name.

```sh
cd deploy && cp .env.example .env   # set DOMAIN, PUBLIC_URL, ADMIN_PASSWORD, QR_SECRET
docker compose up -d --build
sh smoke.sh https://your-name
```

The full guide, including tunnels, printed spot codes, backups and a day-of checklist, is in [`docs/DEPLOY.md`](docs/DEPLOY.md).

The online demo, on the `online` branch, splits the two: the frontend on Vercel and the API alone on a server (`docker compose -f docker-compose.api.yml up -d --build`). See "Online demo" in [`docs/DEPLOY.md`](docs/DEPLOY.md).

### Adding art

Save frames as `art/frames/<sprite>/<animation>-<n>.png`, then:

```sh
cd art && npm ci && npm run build && npm test
```

The packed sheets and icons in `frontend/public/assets/sprites/` are generated; never edit them by hand.

---

## Repository layout

```
BoothBait/
├── backend/
│   ├── cmd/            server, spotcodes, loadtest
│   ├── internal/       api, boss, game, model, player, qr, quiz, store, venue
│   └── data/questions/ one pool per boss, shelved/ for RustRover
├── frontend/
│   ├── src/            api, store, pages, features, components, lib, types
│   ├── public/assets/  sprites, backgrounds, maps, audio, fonts, ui
│   ├── e2e/            Playwright against the mock
│   └── e2e-real/       Playwright against the real backend
├── art/                source frames and the sprite packer (not shipped)
├── deploy/             Docker Compose, Caddy, backups, smoke test
└── docs/               rules, API contract, deploy guide, findings
```

## Documentation map

| File | What it holds |
|---|---|
| [`docs/FEATURES.md`](docs/FEATURES.md) | What the game does, as a checklist with the state of each feature |
| [`docs/features/`](docs/features/) | The rules: [boss fight](docs/features/boss-fight.md), [flags and scoring](docs/features/flags-and-scoring.md), [display and admin](docs/features/display-and-admin.md) |
| [`docs/API.md`](docs/API.md) | The backend–frontend contract: endpoints, errors, WebSocket messages, settings |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Hosting, backups, printed codes, checklist for the day |
| [`docs/FINDINGS.md`](docs/FINDINGS.md) | Discoveries, gotchas and decisions, with reasons |
| [`CLAUDE.md`](CLAUDE.md) | Rules for agents working in this repo |
