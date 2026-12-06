# Pre-demo review (issue #41)

Issue #41 lists what is missing before the demo. This file checks each claim against the repo at `d71a373` (2026-12-06) and the remote branches, and says which source to trust. We are short on time, so the goal is an MVP and a well made demo, not full coverage.

> **Update:** `feat/screen-effects` and `feat/hub` were merged after this review (#42 and #43), so their rows below and the first step are done. BARE-CODES is in PR #45.

**Rule used for "stronger truth":** the code, the tests and the remote branches beat the notes (`FEATURES.md`, `ROADMAP.md`, `IN_PROGRESS.md`, `HANDOFF.md`, `DEMO.md`). Notes are written once and drift. The only exception is a "not yet tried on a phone" or "not proven" line: no file can prove that, and the notes are right until someone tries it.

## 1. Where the issue is out of date

| Claim in the issue | What the repo shows | Trust |
|---|---|---|
| Hub screen is local only and uncommitted | `origin/feat/hub` exists (2 commits, `e6e8b05`), not merged, not claimed in `IN_PROGRESS.md` | Repo. Open the PR; claim it |
| Death animations for CLion and PyCharm still to do | `origin/feat/screen-effects` has `bf2c128` "add the deaths of CLion and PyCharm and the wizard's new one" and `1085d0f` (the wizard's and cobra's full-screen attacks, DA5's screen effects). Not merged, not claimed | Repo. Review and merge instead of redoing |
| BARE-CODES and email registration are in a local worktree | No branch on the remote has them. They exist only on St1viG's Mac | Issue (nothing to check here). Push them |
| `AIR_LOG.md` has no entry for DA2, DA3 | Both have entries (lines 130 and 136). Missing: BE3, I6, FE-E2E, FE-PERF, SHELVE-ROVER, UI-FIGHT-3 | Repo. Log is shorter than the issue says, but still incomplete |
| `IN_PROGRESS.md` lists DA2 twice | True: the second copy under `### DA2` is unticked while the row is `done` | Fixed in this change |
| "Where things stand" in `ROADMAP.md` is stale | True (dated 2026-12-05 with BE8, says C0 and DA5 are the only open work) | Rewritten in this change |
| Docker stack never built; images may not exist | Dockerfiles use `golang:1.27-alpine` and `node:26-alpine` (`go.mod` says `go 1.27`). Nothing in this checkout can confirm the tags exist | Issue. Still unverified; first thing to run |
| `e2e:real` not in CI | True: CI runs `npm run e2e` only | Both agree |
| `venue.png` and `venue.json` missing | True: `frontend/public/assets/maps/` holds only a README | Both agree |
| `DEMO.md` out of date | True, it states `fb2fb00` and "no backend". A banner now points here | Repo. Needs a rewrite (see below) |

## 2. Recommendation per section (time is short)

Do first, in this order. Everything else is cut or "say it honestly" in the pitch.

1. **Get real code onto `main`.** Push BARE-CODES, email registration (C0 change, needs a review by the other two) and open PRs for `feat/hub` and `feat/screen-effects`. Unpushed work is lost if the Mac dies. Highest value, lowest cost.
2. **Run the Docker stack behind a tunnel on two real phones** (`docs/DEPLOY.md`). This one run covers: HTTPS, camera scanner, compass, vibration, iOS sound, door animation, safe areas, Safari container queries, and it is the best chance to see BUG-START. Without it the live demo is a gamble. If it fails, fall back to the browser mock demo (`?mock=1`), which is proven in CI.
3. **Venue setup (E2):** a plain `venue.png` (a floor plan photo or a drawn rectangle is fine) and `venue.json`. Place 3 to 5 spots, not more. Print the static codes with `backend/cmd/spotcodes` and scan each once. The event server must use the same `QR_SECRET` as the one the codes were printed from.
4. **Rewrite `docs/DEMO.md`** around the real flow (title menu, booth registration, fight, capture, display). Add the missing `AIR_LOG.md` entries and tick "Building with JetBrains Air": it is half the pitch. Both are doc-only and safe.
5. **BUG-START:** timebox. Only a repro in a group fight is known (`HANDOFF.md`). If step 2 does not show it, demo with solo fights and one group fight at most, and keep a restart handy. Do not start a deep fix the day before.

### Section by section

| Section | Verdict |
|---|---|
| 1. Blockers | Must do: phones and HTTPS (one combined run). Timebox: BUG-START. Cut: making `e2e:real` stable and adding it to CI. It is a test of the harness, not of the demo. Cut: I5 tuning beyond one playtest. Adjust health and damage in the admin panel on the day, if the settings allow it |
| 2. Unpushed work | Must do, see step 1. Hub is a nice to have; BARE-CODES matters because it is the fallback for the tablets |
| 3. Venue setup | Must do the map and spots. Tablets are optional: static codes are enough. Display on a big screen: try once, and if the map or stats misbehave, show the leaderboard and feed only |
| 4. Art | Merge the CLion and PyCharm deaths from `feat/screen-effects`. Cut: real player and flag art, restyling the secondary screens, the victory screen (not in the export), unless time is left. Quick win: rename the mock spot "Rust corner" (it appears in the mock data and tests, see `grep -rn "rust-corner"`) |
| 5. Admin and clock | Click through the tabs once during step 2 with a real server. Prizes and passive points: tick them in `FEATURES.md` only if seen working, otherwise do not claim them on stage |
| 6. Decisions | Decide now, one line each (suggestions below). Do not research them |
| 7. Demo material | Must do, see step 4 |
| 8. Small doc fixes | Done here |

### Decisions the team has to make (suggested answers)

| Question | Suggestion |
|---|---|
| Can the booth's flag be captured? | No. The booth is the entry point; a capturable flag there adds a case to test and to explain |
| Points and flags of a player with no email | They stay on the leaderboard under their username. The prize needs an email, so a winner without one is skipped for the prize and the next place gets it |
| Tie or two places for one player | Earlier first capture wins the tie. A player takes only the best place they hold |
| Final combat values | Keep the defaults, after one playtest with 3 or 4 people during step 2. Change only if a round is clearly far from about a minute |
| Which fight the display streams (BE12) | Keep the BE12 proposal. It is implemented and tested |
| C0 review by all three | Each reads `docs/API.md` once, 15 minutes. After the email registration change lands, since it changes the contract |

## 3. FEATURES.md drift

Many lines under "Rounds and fights" still say "(in progress)" and are unticked although the server runs them and `frontend/e2e-real/` plays them. They should be ticked or left as they are only after the phone run. DA4's "Large question pool per boss" is unticked although the pools are done (the Go check passes in CI). Update these in the same pass as step 4, not before, so the file shows what was seen working.
