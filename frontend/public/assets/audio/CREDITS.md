# Audio credits

The clips in `sfx/` come from the CC0 `combat-sounds` set of
[moritzbrantner/asset-tooling](https://github.com/moritzbrantner/asset-tooling/blob/main/docs/combat-sounds.md)
(release `combat-sounds`, tar sha256 `f490c0676bfdce1d0ae309efc3f11ef955da0a1d9e3de3192fc36d60ee5ae15c`).
Each is a trimmed, normalised mono 44.1 kHz WAV, copied unchanged except `attack-*`, which is a mix of two of them. The sources are Kenney's packs
(<https://kenney.nl>) released under CC0 1.0, so no credit is needed, but it is given anyway.

| File | Plays for | Cue in the set | Source (Kenney) |
|---|---|---|---|
| `hit-1.wav`, `hit-2.wav`, `hit-3.wav` | a correct answer hits the boss (`bossHit`) | `combat.hit` | Impact Sounds, `impactPunch_medium_000` to `002` |
| `crit.wav` | a critical hit (`crit`) | `combat.counterUsed` | Impact Sounds, `impactPunch_heavy_002` + `impactMetal_heavy_000` |
| `correct.wav` | a correct answer (`correct`) | `ui.confirm` | Interface Sounds, `confirmation_001` |
| `attack-1.wav`, `attack-2.wav`, `attack-3.wav` | the boss hurts the player: a wrong or missed answer (`wrong`) | `combat.hurt` layered with `combat.blocked`, made here | Impact Sounds, `impactSoft_medium_000` to `002` (a bass thud) mixed 1:1 with `impactMetal_medium_000`, `001`, `003` (a metal clang), peak set to -3 dBFS |
| `door.wav` | a fight begins (`start`) | `world.opened` | RPG Audio, `creak1` |
| `defeat.wav` | the player dies (`death`) | `combat.defeat` | Impact Sounds `impactSoft_heavy_001` + Music Jingles `jingles_SAX01` |
| `clear.wav` | the boss falls (`victory`) | `encounter.clear` | Music Jingles, `jingles_STEEL02` |
| `click.wav` | the last seconds' countdown tick (`tick`) | `ui.click` | Interface Sounds, `click_001` |

The set's own notes say the defeat and clear jingles were picked by pitch contour, not by ear.

## Music

`music/karma.mp3` is "Karma" from Mixkit (<https://mixkit.co/free-stock-music/>, item 1183), under the
Mixkit Stock Music Free License, re-encoded to 96 kbps MP3 with its tags removed. It loops in the player app.
