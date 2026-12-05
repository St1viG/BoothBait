# Handoff

## 2026-12-05

- Still planning. The game design is written up in `docs/FEATURES.md` and `docs/features/`, and decisions are in `docs/FINDINGS.md`. No game code yet.
- Next: settle the remaining open questions (squad joining, squad question timing, time of peace), then fill in `ROADMAP.md`.

## 2026-12-05 (rules update)

- Game rules updated in `docs/FEATURES.md` and `docs/features/`: capture rules, 1 minute rounds, per-POI cooldown, 3 hour flag reset, QR refresh, saving state and admin settings. Reasons are in `docs/FINDINGS.md`.
- Next: answer the remaining open questions, especially the squad capture rule and what happens when a round times out, then fill in `ROADMAP.md`.
- Log agent work in `docs/AIR_LOG.md` as you go; the demo must show how Air was used.

## 2026-12-05 (round rules)

- Squad fights are gone: a round has up to 5 players racing on their own, and only the fastest kill wins. Flags reset every 2 hours. Details in `docs/features/` and `docs/FINDINGS.md`.
- Still open: whether boss questions also cover IDE features, and whether all players in a round get the same questions.

## 2026-12-05 (group fights, pause and reset)

- Rules for solo and group fights, the 15 second join window, pause and reset are in `docs/features/boss-fight.md` and `docs/features/flags-and-scoring.md`, with reasons in `docs/FINDINGS.md`. The squad questions in the first entry above are settled.
- Still open: whether players who die in a group fight before the win lose points, what a group fight without a kill gives, what happens to running rounds on pause, and whether boss questions also cover IDE features.
- Next: answer those, then fill in `ROADMAP.md`.
