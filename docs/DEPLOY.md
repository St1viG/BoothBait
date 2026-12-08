# Deploying BoothBait

How to put the game on a public HTTPS address, keep copies of its data, and what to check on the day.

Phones need HTTPS for the camera, and a scanned QR code opens a link that must work on mobile data as well as on the venue Wi-Fi. So the game runs on one machine with a public name, behind Caddy, which gets and renews the HTTPS certificate by itself.

## What is in `deploy/`

| File | What it does |
|---|---|
| `docker-compose.yml` | The stack: `caddy`, `backend`, `frontend` (a one-shot build) and `backup` |
| `Caddyfile` | HTTPS, the built frontend with fallback to `index.html`, and `/api/` (WebSocket included) and `/health` to the backend |
| `backend.Dockerfile` | Go build of `backend/cmd/server` with `CGO_ENABLED=0`, then a small Alpine image that runs as user 10001 |
| `frontend.Dockerfile` | Node build of `frontend/`; when run it copies `dist/` into the volume Caddy serves, then exits |
| `backup.Dockerfile`, `backup.sh` | Copies the SQLite database every few minutes and keeps the last few copies |
| `smoke.sh` | Checks a running deployment from outside, through the proxy |
| `backend-entrypoint.sh` | Copies shipped question pools into the data volume (never over a pool the admin replaced), then starts the server |
| `.env.example` | Every setting; copy it to `deploy/.env` |
| `docker-compose.api.yml`, `Caddyfile.api` | The online demo: the same `backend` and `backup`, and a Caddy for the API alone, no frontend ([below](#online-demo-frontend-on-vercel-api-on-a-vps)) |

```
phone ──HTTPS──> caddy ──/api/*, /health──> backend :8080  (SQLite + pools in volume app-data)
                   │
                   └── everything else ──> files from volume frontend-dist (built by `frontend`)
```

Only `caddy` publishes ports. The backend is not reachable except through it.

The task asked for three services; `backup` is a fourth, behind the compose profile `backup`, which `.env.example` switches on. Without it the stack still starts, but nothing copies the database.

## Settings

All in `deploy/.env` (from `.env.example`). The file is ignored by git.

| Variable | Used by | Meaning |
|---|---|---|
| `DOMAIN` | Caddy | Host name phones open, for example `play.example.com`. Use `:80` behind a tunnel (see below) |
| `PUBLIC_URL` | backend | Start of the links in QR codes, `https://play.example.com`, no trailing slash. With a tunnel, the tunnel's address |
| `ADMIN_PASSWORD` | backend | Password of the admin panel. Without it the admin API is off |
| `QR_SECRET` | backend | Signs the QR codes, at least 16 characters. Keep it: with another one the printed booth code stops working |
| `STATIC_QR` | backend | `1` fixes the codes of all POIs so they can be printed ([below](#printed-spot-codes)). Default `0`: they rotate |
| `GOOGLE_CLIENT_ID` | backend | Online demo only: the OAuth client id of Google's sign-in button, with which players save their accounts ([below](#google-sign-in)). Unset: saving is off |
| `GAME_MODE` | backend | `venue` (default): the game at an event. `online`: the online demo, where a tap on a spot starts a fight, a name alone registers and the game starts by itself ([below](#online-demo-frontend-on-vercel-api-on-a-vps)) |
| `COMPOSE_PROFILES` | compose | `backup` starts the backup container |
| `BACKUP_INTERVAL_MIN`, `BACKUP_KEEP` | backup | Minutes between copies (10) and how many copies to keep (36, so six hours) |
| `HTTP_PORT`, `HTTPS_PORT` | compose | Host ports for Caddy, 80 and 443 |

`ADDR` (`:8080`), `DB_PATH` and `QUESTIONS_DIR` are set by the compose file and the image; you do not set them.

## What the backend has to honour

`docs/API.md` names `ADMIN_PASSWORD`, `PUBLIC_URL`, `QR_SECRET` and `ADDR`. The two paths below are not in the contract yet: the names are this task's proposal, and the compose file sets them. For St1viG to check off, or to answer with other names.

As of this task, `backend/cmd/server/main.go` only reads `ADDR` (default `:8080`), serves `GET /health` as `{"status":"ok"}` and shuts down on SIGTERM. Everything else is open.

- [x] `ADDR`: listens on `:8080` in the container (exists).
- [x] `GET /health` answers `200` with `{"status":"ok"}` (exists). Used by the container health check and by `smoke.sh`.
- [x] SIGTERM stops the server cleanly (exists). Compose waits 15 seconds before it kills it, so the final save has time.
- [ ] `PUBLIC_URL`: used for the links in QR codes and the booth's `boothUrl` (BE9, BE11).
- [ ] `ADMIN_PASSWORD`: unset means `admin_disabled` (BE11).
- [ ] `QR_SECRET`: signs the QR codes. The server reads it (BE9); it is used once `internal/qr` is wired into `main.go`.
- [ ] `DB_PATH`: the SQLite file. In the container `/data/boothbait.db`. The server creates the file if it is missing and makes no other path writable (BE2).
- [ ] `QUESTIONS_DIR`: the folder of question pools. In the container `/data/questions`. Load every `*.json` in it; skip names that start with `_` (the sample). The admin panel writes pools here, so it must be writable (BE4, BE11). Without the variable, use `data/questions` next to the binary's working directory, as `go run` from `backend/` needs.
- [ ] SQLite is opened in WAL mode with a busy timeout (`PRAGMA journal_mode=WAL`, `busy_timeout`). `backup.sh` uses `.backup`, which then never blocks a game write for long. The pure Go driver (`modernc.org/sqlite`) is used, no CGO: the image is built that way and has no C compiler.
- [ ] A restart restores rounds and players from the database (BE2, I4). `backup.sh` and "restore" below depend on the database being the whole state.
- [x] The server does not serve the frontend: Caddy does. Unknown `/api/` paths answer with an error body, not HTML.
- [x] WebSocket origin check: compare the `Origin` host with the `Host` header, which Caddy passes on unchanged, or with the host of `PUBLIC_URL`. Behind a tunnel both are the tunnel's name.
- [x] CORS: the origin of `PUBLIC_URL` may call the API from another host, with a preflight answered `204`. Any other origin gets no CORS headers. Same host, as at the venue, changes nothing.
- [x] A WebSocket ping at least every 30 seconds, or the proxy and tunnels (Cloudflare closes idle connections after about 100 seconds) cut quiet connections.
- [ ] Rate limits (`too_many_requests` on login and pairing) must not be per IP alone. On the venue Wi-Fi many phones share one address, and behind Caddy the server sees only Caddy (use `X-Forwarded-For`); behind a tunnel it sees one address for everybody. Partly done: pairing (BE1) reads `X-Forwarded-For` from a proxy and counts only wrong codes, but clients behind one public address still share a limit. The login is BE11.
- [x] Logs go to stdout, without the admin password, tokens or emails.
- [ ] The server runs as a user that can write only `/data`, and does not need root or the network. Exception: an online demo with `GOOGLE_CLIENT_ID` fetches Google's signing keys over HTTPS (`www.googleapis.com`).

## Rented server (the event)

Any small Linux VPS works: 1 to 2 vCPU and 2 GB of memory is plenty for the game, and building the images wants about 1 GB free (add swap on a 1 GB machine). Nothing here was load tested; see "Not checked" at the end.

1. **Name.** Buy or pick a domain and point an `A` record (and `AAAA`, if the machine has IPv6) at the server's IP, a few days ahead. Without a domain, `<ip with dashes>.sslip.io` works, for example `203-0-113-7.sslip.io` for `203.0.113.7`, and Let's Encrypt will issue for it. A short name makes simpler QR codes that scan more reliably.
2. **Machine.** Ubuntu 24.04 LTS or similar. Open the firewall for 22 (SSH), 80 and 443, both TCP and UDP for 443 (HTTP/3). Port 80 must be open even if you only use HTTPS: the certificate is ordered over it.
3. **Docker.** Install Docker Engine and the compose plugin from Docker's own instructions for your distribution (`docs.docker.com/engine/install`). `docker compose version` must work.
4. **Code.** `git clone https://github.com/St1viG/BoothBait.git && cd BoothBait/deploy`
5. **Settings.** `cp .env.example .env`, then edit: `DOMAIN`, `PUBLIC_URL` (`https://` plus the same name), a long `ADMIN_PASSWORD` (`openssl rand -base64 18`) and `QR_SECRET` (`openssl rand -base64 32`). Keep the password and the secret somewhere the team can read them.
6. **Start.** `docker compose up -d --build`. The first build takes a few minutes. `docker compose ps` shows `backend` as healthy and `frontend` as exited with code 0 (that is right: it is a one-shot job).
7. **Check.** `sh smoke.sh https://your-name`. Then open the address on a phone that is on mobile data, not on your Wi-Fi. The padlock must be there. If Caddy says it cannot get a certificate, `docker compose logs caddy` has the reason, usually DNS that has not spread yet or a closed port 80.
8. **Admin.** Open `https://your-name/admin`, log in, create the POIs and pair the tablets (`docs/features/display-and-admin.md`).

Later:

| What | Command (in `deploy/`) |
|---|---|
| New code | `git pull && docker compose up -d --build` (the one-shot `frontend` job runs again by itself) |
| Logs | `docker compose logs -f backend` (or `caddy`, `backup`) |
| Restart the server | `docker compose restart backend` |
| Stop, keep all data | `docker compose down` |
| Stop and delete the database, certificates and backups | `docker compose down -v`. Never on the event day |

## Testing on real phones with a tunnel

A tunnel gives a public HTTPS address to the Docker stack on your laptop, so phones can test the game before there is a server. The tunnel does the HTTPS, so Caddy serves plain HTTP.

1. In `deploy/.env` set `DOMAIN=:80`. If port 80 is taken on the laptop, also set `HTTP_PORT=8080` and point the tunnel at 8080.
2. Start the tunnel first, because the backend needs its address:
   - Cloudflare, no account needed: `cloudflared tunnel --url http://localhost:80`. It prints `https://<random words>.trycloudflare.com`. The address changes every time the tunnel starts, so QR codes printed from it stop working.
   - ngrok: `ngrok http 80`. The free plan can have one fixed address per account; check ngrok's current instructions for the flag. Free addresses show a warning page to a browser's first visit, which will confuse players: prefer Cloudflare for phone tests.
3. Set `PUBLIC_URL` to that address, and `ADMIN_PASSWORD` and `QR_SECRET`, then `docker compose up -d --build`.
4. `sh smoke.sh https://<tunnel address>`, then open it on phones. For a fixed address that survives restarts, use a named Cloudflare tunnel on a domain you own (`cloudflared tunnel create`, see Cloudflare's docs), and run it on the same machine as the stack.

Without Docker, `go run ./cmd/server` and `npm run dev` also work behind a tunnel, but Vite refuses requests whose `Host` is not allowed (it answers "Blocked request"). That setting is `server.allowedHosts` in `frontend/vite.config.ts`, which is not part of this task; the Docker stack is what the event uses, so test that one.

A tunnel from a laptop is for testing. For the event use the rented server: a laptop that sleeps, or a Wi-Fi that drops, ends the game.

## Online demo: frontend on Vercel, API on a VPS

Main's stack serves the frontend and the API from one host. The online demo splits them: Vercel serves the built frontend from its CDN, and a small server runs Caddy, the Go server and the backups. The page then calls the API on another origin.

```
browser ──HTTPS──> Vercel (boothbait.example.com): the built frontend
   │
   └──HTTPS, REST + WebSocket──> caddy (boothbait-api.example.com) ──> backend :8080
```

- **The frontend learns the API's address at build time** from `VITE_API_URL`. REST calls and the WebSocket go there directly. Vercel's rewrites cannot proxy a WebSocket, so `/api/` cannot simply be forwarded.
- **The server allows the frontend's origin** (CORS, and the WebSocket's origin check) because `PUBLIC_URL` is set to the frontend's address. There is no separate list of allowed origins.

### Names

Two names under your domain, siblings rather than nested:

| Name | DNS record | Points at |
|---|---|---|
| `boothbait.example.com` | `CNAME` | Vercel (Vercel's domain settings show the target) |
| `boothbait-api.example.com` | `A` (and `AAAA` with IPv6) | the server's IP |

`boothbait-api.` rather than `api.boothbait.`: if the domain is ever proxied by Cloudflare, its free certificate covers one level of subdomain only.

### The server

As in "Rented server" above, with these changes:

1. Check out the demo's branch: `git clone https://github.com/St1viG/BoothBait.git && cd BoothBait && git checkout online && cd deploy`.
2. In `deploy/.env`:
   - `DOMAIN=boothbait-api.example.com`, the API's name.
   - `PUBLIC_URL=https://boothbait.example.com`, the frontend's address, with no trailing slash.
   - `ADMIN_PASSWORD` and `QR_SECRET` as before.
   - `GAME_MODE=online`.
3. Start the API stack: `docker compose -f docker-compose.api.yml up -d --build`. Use the same `-f` with every later command (`ps`, `logs`, `pull`).
4. Check it as the frontend would: `SMOKE_API_ONLY=1 SMOKE_ORIGIN=https://boothbait.example.com sh smoke.sh https://boothbait-api.example.com`. This skips the frontend checks and adds a CORS preflight from that origin.

The project name is `boothbait` in both compose files, so they share volumes. Run one or the other on a machine, not both.

### Vercel

1. Import the GitHub repository as a new project.
2. **Root Directory**: `frontend`. The framework (Vite), the build command and `dist` come from `frontend/vercel.json`.
3. **Production Branch** (Settings → Git): `online`.
4. **Environment variables**: `VITE_API_URL=https://boothbait-api.example.com`, `VITE_GAME_MODE=online`, and `VITE_GOOGLE_CLIENT_ID` (see below). They are read at build time, so redeploy after changing them.
5. Add `boothbait.example.com` under Domains.
6. **Analytics** (optional): turn on Web Analytics in the project. The online production build loads Vercel's script itself (`frontend/src/lib/analytics.ts`); other builds never do.

`frontend/vercel.json` adds what Caddy adds on main:
- every path that is not a file goes to `index.html`, so `/hub`, `/admin` and a reload work
- a missing `/assets/` file stays a 404
- `Referrer-Policy: same-origin`
- caching for `/assets/`

### What the online mode changes

The server with `GAME_MODE=online` and the frontend with `VITE_GAME_MODE=online` go together:

- **Tap to fight.** A spot's card on the Hub and the Dungeons has a Fight, Claim or Steal button. It calls `POST /api/pois/{poiId}/fight`, which follows the same rules as a scan: cooldowns, holders, full rounds and pauses. The venue server refuses that route (`online_only`).
- **No scanner.** No button or link leads to it. `/scan?code=` still works, so a printed stone could still be used in person.
- **A name is enough.** There is no email field, no email prompt after the first fight, and no email card in the Camp. The server stores none.
- **The game is always on.** The server starts it at boot if it has not started. After a wipe in the admin panel, press Start.
- **Settings for short visits.** On an empty database the server starts from `OnlineConfig()`: a 5 s join window, a 1 minute cooldown and flags that reset daily. Change them in the admin panel (`/admin` on the Vercel address) like any other setting.

### Google sign-in

Players start as guests with a name. After their first fight, and from the Camp, they can save their account with Google. The register screen's "Played before?" then signs them in on any device. Their other devices stay signed in. Without a client id, the game works the same but nobody can save.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project (or reuse one).
2. **Google Auth Platform → Branding** (the OAuth consent screen):
   - user type External
   - the app's name and a support email
   - the home page `https://boothbait.example.com`
   - the privacy policy `https://boothbait.example.com/privacy.html`, served from `frontend/public/privacy.html`
   - your domain under authorized domains
3. **Data access**: only the default `openid`, `email` and `profile` scopes. These are not sensitive, so Google does not have to review the app. The server keeps only the account's id.
4. **Audience**: publish the app. While it is in testing, only the test users you list can sign in.
5. **Clients → Create client → Web application**. Under authorized JavaScript origins, add `https://boothbait.example.com` and, for local work, `http://localhost:5173`. No redirect URI is needed: the button uses a popup.
6. Copy the client id (`…apps.googleusercontent.com`):
   - set `GOOGLE_CLIENT_ID` in `deploy/.env` on the server, then `docker compose -f docker-compose.api.yml up -d`
   - set `VITE_GOOGLE_CLIENT_ID` in Vercel, then redeploy

The server checks each credential with Google's published keys: signed by Google, for this client id, not expired. It needs outbound HTTPS to `www.googleapis.com` for that.

On the mock (`?mock=1`), the button is a stand-in that needs no Google. That is how `npm run e2e` tests saving and signing in.

### Local check, two origins

To see the split without deploying:

```
cd backend && GAME_MODE=online PUBLIC_URL=http://localhost:5173 ADMIN_PASSWORD=dev go run ./cmd/server
cd frontend && VITE_API_URL=http://localhost:8080 VITE_GAME_MODE=online npm run dev
```

`npm run e2e:real` runs the same split in a real browser (`frontend/e2e-real/online.e2e.ts`).

In the browser's network tab, requests go to `:8080` and answers carry `Access-Control-Allow-Origin: http://localhost:5173`.

## Backups

The `backup` container runs `backup.sh loop`: every `BACKUP_INTERVAL_MIN` minutes it makes a copy of `/data/boothbait.db` with SQLite's online backup, checks the copy with `PRAGMA integrity_check`, names it `boothbait-<UTC date>-<UTC time>Z.db` in the `backups` volume and deletes all but the newest `BACKUP_KEEP`. A copy that fails the check is thrown away, so a bad copy never pushes out a good one. The defaults (10 minutes, 36 copies) keep six hours.

| What | Command (in `deploy/`) |
|---|---|
| List copies | `docker compose exec backup ls -l /backups` |
| Copy now | `docker compose exec backup sh /usr/local/bin/backup.sh once` |
| Download them | `docker compose cp backup:/backups ./backups-copy` |
| Download the question pools too | `docker compose cp backend:/data/questions ./questions-copy` (the pools admins replaced exist only in the volume) |

Copies on the same disk do not help if the server is lost. On the event day pull them to another machine now and then (the `docker compose cp` line above, run over SSH or from a laptop with `DOCKER_HOST=ssh://user@server`), and once more when the game ends.

Outside Docker, `DB_PATH=... BACKUP_DIR=... sh backup.sh once` works wherever `sqlite3` is installed, for example from cron.

### Restore

Players' tokens are in the database, so after a restore their phones keep working; points earned after the copy are lost.

```sh
cd deploy
docker compose stop backend
docker compose run --rm --no-deps --entrypoint sh backup -c 'ls /backups'          # pick a name
docker compose run --rm --no-deps --entrypoint sh backup -c \
  'rm -f /data/boothbait.db-wal /data/boothbait.db-shm && cp /backups/boothbait-YYYYMMDD-HHMMSSZ.db /data/boothbait.db'
docker compose start backend
sh smoke.sh https://your-name
```

The `-wal` and `-shm` files belong to the old database and must go, or SQLite would apply them to the restored file. Stop the `backup` container first (`docker compose stop backup`) if you want no new copy while you work, and start it again after.

## The booth's QR code

Players register from a QR code of `<PUBLIC_URL>/register`, which holds no secret. The booth's boss has its own code. As a link it is: `<PUBLIC_URL>/scan?code=<booth code>`.

1. Settle `PUBLIC_URL` and `QR_SECRET` first: the code depends on both. Change either later and every printed code is wrong.
2. Create the booth POI in the admin panel (`kind` `booth`). Its `boothUrl` is the link to print.
3. The booth's code is fixed, so it can be printed. A tablet at the booth, if there is one, shows the same code. Moving the booth to another POI makes a new code.
4. Make the picture, with one of (neither was run for this task):
   - `qrencode -t SVG -l H -m 4 -o booth-qr.svg 'https://...'` (package `qrencode`)
   - `npx qrcode -t svg -o booth-qr.svg 'https://...'` (the npm package `qrcode`)

   Do not paste the link into a website that makes QR codes: it holds the booth's code.
5. Print it black on white, 8 cm or more across for scanning from a metre away, with the white border kept (at least four squares wide). Matt paper or matt lamination: glossy paper shines under venue lights.
6. Scan the print with an iPhone and an Android phone, at the distance and in the light of the booth, and check that it opens the registration page. Print a spare.

## Printed spot codes

Spot codes normally rotate, so a photo of one cannot be used to fight from somewhere else. For a demo without tablets, `STATIC_QR=1` makes them fixed. **Anyone with a photo of a fixed code can then start that fight from anywhere.**

1. Settle `PUBLIC_URL` and `QR_SECRET`, as for the booth.
2. Set `STATIC_QR=1` and restart the server. Create the POIs in the admin panel and start the game.
3. Print the links, with the server's values and the ids of the POIs:

   `cd backend && PUBLIC_URL=https://your-name QR_SECRET='...' go run ./cmd/spotcodes clion-lab rust-corner`

   The command does not know which POIs exist, so a mistyped id gives a code the server refuses. A paired tablet shows the same link.
4. The booth's link is the `boothUrl` in the admin panel, as before.
5. Make and print the pictures as for the booth, and scan each print once.

Setting `STATIC_QR` back to `0` and restarting turns every printed spot code off; the booth's keeps working.

### Codes without a web address

A print can hold the code alone, the part of the link after `code=`, for example `spot-1.static.Xy...`. The in-app scanner reads it; a phone's camera app only shows the text. Such a print can be made before the game has an address, and stays good if the address changes. It depends on `QR_SECRET`, the POI's id and, for a spot, `STATIC_QR=1`.

- Print `PUBLIC_URL=http://unused QR_SECRET='...' go run ./cmd/spotcodes spot-1 spot-2` and keep what follows `code=`. The booth's code is the same part of its `boothUrl`.
- Players need a way into the app: a QR code of `<PUBLIC_URL>/register`, shown on a screen or printed once the address is settled. They register there, open the scanner from the map and scan a boss.
- The scanner needs HTTPS and camera permission. There is no other way to enter such a code.

## Event day checklist

Days before:

- [ ] Name points at the server; `docker compose ps` is healthy; `sh smoke.sh https://your-name` passes, with `SMOKE_STRICT=1` once the backend has its WebSocket.
- [ ] The page opens on a phone on mobile data and on the venue Wi-Fi (some venue networks block devices from each other or sit behind a login page; ask what it does).
- [ ] A whole fight played on two real phones, one iPhone and one Android: scan, register, fight, capture, profile.
- [ ] Restart test: `docker compose restart backend` in the middle of a fight, and the phones come back.
- [ ] Restore test: take a copy, change something, restore the copy, check the change is gone.
- [ ] `ADMIN_PASSWORD` is in the team's shared place; at least two people can log in.
- [ ] `QR_SECRET` is kept with it, and has not changed since the booth code was printed.
- [ ] POIs, bosses, pools, settings and the schedule are set in the admin panel; every pool has questions at all three difficulties.
- [ ] Tablets paired, charged or on power, screen sleep off, browser in full screen. The display is cast and readable from where people stand.
- [ ] Booth QR printed, scanned on both phone types, and a spare printed (see above).
- [ ] Backups: `ls -l /backups` shows a copy younger than the interval; one copy pulled to another machine.
- [ ] Server clock is right (`timedatectl`); the game's times and the schedule use the server's clock.
- [ ] Disk has room: `df -h` and `docker system df`.
- [ ] The commit that is deployed is written down, so you can go back to it.

On the day, before the doors open:

- [ ] `git pull && docker compose up -d --build`, unless nothing changed, then `sh smoke.sh`.
- [ ] Wipe the game (admin panel, asks for confirmation) to remove test players, then check the settings are still there.
- [ ] Start the game at the planned time, or schedule it.

During:

- [ ] Someone watches `docker compose logs -f backend` and `docker stats`.
- [ ] A fresh copy exists every interval; pull one to another machine every hour or so.
- [ ] If the server restarts, check the game state on the display, then `smoke.sh`.
- [ ] If the venue Wi-Fi fails, players switch to mobile data: the link works from anywhere.

After:

- [ ] Take a last copy and pull it, with the pools.
- [ ] Copy the prize winners from the admin panel before stopping anything.
- [ ] `docker compose down` (without `-v`) until the data is no longer needed.

## Checked and not checked

Checked on a Windows machine without Docker's engine running:

- `docker compose --env-file .env.example config`: the compose file is valid, and all three variables with `:?` are asked for when missing.
- `bash --posix -n` on the three shell scripts.
- `backup.sh` with a stand-in `sqlite3` that copies the file: naming, keeping the last K, rejecting a copy that fails the check, skipping a missing database, bad settings, and a clean stop on SIGTERM in loop mode.
- `smoke.sh` against a small local Node server that answers as the proxy should: all checks, the failure paths, and the WebSocket check with and without an upgrade.

Not checked, because the tools or the server were missing:

- Building the three images (no Docker engine running, and the Go server has no database or WebSocket yet). The base image tags `golang:1.27-alpine` and `node:26-alpine` follow `backend/go.mod` and the CI workflow; if one does not exist, set `GO_VERSION` or `NODE_VERSION` in the Dockerfile.
- `caddy validate` and `shellcheck` (not installed; the sandbox did not allow running the binaries that were downloaded for it). Run `caddy validate --config deploy/Caddyfile --adapter caddyfile` and `shellcheck deploy/*.sh` before relying on them. The Caddyfile has not been read by Caddy at all.
- `backup.sh` with the real `sqlite3`, in the Alpine image.
- Certificates, the tunnel steps, the QR commands, and the server steps on a real machine.
- Load: how many phones one small server holds.
