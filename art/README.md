# Sprites

Source art for the bosses, players and flags. The frontend ships the packed sheets in `frontend/public/assets/sprites/`, which are generated from this folder. Do not edit them by hand.

## Adding your art

1. Save one PNG per frame in the sprite's folder, named `<animation>-<number>.png`, for example `frames/clion/idle-0.png`, `frames/clion/idle-1.png`.
2. Run `npm ci` once, then `npm run build`.
3. Run `npm test`, and commit both the frames and the sheets.

The art can arrive piece by piece. An animation without frames keeps its placeholder; once the sprite has `idle` frames, it borrows the first four of them instead, so a character never changes into its stand-in during a fight. `sheet.json` still marks it with `"placeholder": true`.

| Folders in `frames/` | Packed size of a frame | Animations (`*` loops) |
|---|---|---|
| `clion`, `rustrover`, `pycharm`, `intellij-idea`, `webstorm` | 256 x 256 | `idle*`, `attack`, `hurt`, `death` |
| `red`, `blue`, `green`, `yellow`, `purple` | 192 x 192 | `idle*`, `attack`, `hurt`, `death`, `victory*` |
| `flags` | 128 x 128 | `neutral*`, `capture`, `held*`, `own*` |

- A boss with a second attack has it as `special`, added to that sprite in `sprites.config.mjs`; the fight screen takes turns between the two. `intellij-idea`, `clion` and `pycharm` have one.
- A row named `...fx` is a full screen overlay of an attack, 1280 x 1152 art fitted like any frame. `pycharm` has `bitefx` and `spitfx`; which attack shows what is listed in `frontend/src/features/battle/effects.ts`.
- A boss with several hit reactions names each `hurt...`; the fight screen and the venue display pick one per hit. `clion` has `hurt`, `hurtleft` and `hurtright`. A boss whose hit art starts with a white flash (`clion`, `pycharm`, `webstorm`) is listed in `OWN_HIT_FLASH` in `frontend/src/lib/bosses.ts`, and the screen adds none.
- A sprite can also change a speed for itself there, as `intellij-idea` does.
- `neutral` is an uncaptured flag, `capture` raises a new flag, `held` is a flag someone else holds and `own` is the player's own.
- Frame sizes, animations and speeds (`fps`) are set in `sprites.config.mjs`.

## Boss icons

Every boss with art also gets two 128 x 128 icons next to its sheet, cut from the first `idle` frame by `npm run build`:

- `icon.png`: the head alone.
- `icon-dark.png`: its silhouette, black with a one pixel violet edge, for a boss the player has not met yet.

`icons.config.mjs` holds the box to cut for each boss, `[x, y, width, height]` in the 256 x 256 frame. To change an icon, change its box (or `round: true`, which ends a bust in a curve), rebuild, and look at the two PNGs. A boss with no entry has no icon, and a boss whose first idle frame is missing is skipped. The app gets the URL from `bossIconUrl` in `frontend/src/lib/bosses.ts`.

## Rules for frames

- PNG with a transparent background.
- All frames of one folder have the same pixel size. Any size works: larger frames are shrunk smoothly, smaller ones are enlarged by a whole factor so pixel art stays sharp.
- The whole picture is fitted, not trimmed. It is centered and stands on the bottom edge, so keep the character in the same place in every frame.
- Number frames from 0 or 1 without gaps, at most 16 per animation.
- The five player colors are separate art. The packer does not recolor.

The build stops and names the file if a frame breaks a rule, and writes nothing until every frame is fine.

To try art without touching the committed sheets:

```sh
node build.mjs --frames <folder with sprite folders> --out <output folder>
```

## Using a sprite in the app

Each sprite has a folder in `frontend/public/assets/sprites/` with `sheet.png` and `sheet.json`:

| Sprite | Path under `/assets/sprites/` |
|---|---|
| Boss | `bosses/<bossId>/`, with the ids listed in `backend/data/questions/README.md` |
| Player | `player/<red, blue, green, yellow or purple>/` |
| Flag | `flags/` |

`sheet.json` looks like this:

```json
{
  "image": "sheet.png",
  "frameWidth": 256,
  "frameHeight": 256,
  "columns": 4,
  "rows": 4,
  "animations": {
    "idle": { "row": 0, "frames": 4, "fps": 6, "loop": true, "placeholder": true }
  }
}
```

- Each animation is one row. Frame `i` starts at `x = i * frameWidth`, `y = row * frameHeight`.
- Read `frames`, `columns` and `row` from the file. They change when real art replaces a placeholder.
- An animation with `loop: false` plays once and stays on its last frame.
- Characters stand on the bottom edge of the frame, so align sprites by their bottom center.
- Scale with `image-rendering: pixelated` for the placeholders.

## Boss look

Each boss is a creature for its product, combined with a logo tile showing the product initials. The team may use JetBrains branding.

| Boss | Creature | Initials |
|---|---|---|
| CLion | lion with a mane | CL |
| RustRover | crab-like rover with claws | RR |
| PyCharm | snake | PC |
| IntelliJ IDEA | lightbulb golem | IJ |
| WebStorm | storm cloud with lightning | WS |

## Placeholders

`lib/placeholder.mjs` draws the stand-ins on a 32 x 32 canvas. They only show which sprite and which animation is playing.
