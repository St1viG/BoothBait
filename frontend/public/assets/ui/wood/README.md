# Wood and parchment textures

The textures of the player app's wood look, from the team's "wood" design mockups (Title, Hub, Quest map, Scan rune stone, Boss fight, Flag captured, Camp). They are drawn for a 540 x 960 artboard; `frontend/src/assets/ui/wood.css` scales them with the screen and uses them through its classes.

| File | Size | What it is | Class |
|---|---|---|---|
| `board.png` | 540 x 960 | dark boards behind a whole screen | `.wood-board` |
| `parchment.png` | 540 x 600 | parchment | `.wood-paper`, `.wood-paper-old` |
| `paper-edge.png` | 48 x 48 | the torn edge drawn over parchment, a 14 px border image | `.wood-paper` |
| `paper-mask.png` | 48 x 48 | the mask that tears the parchment's edge, a 14 px mask border | `.wood-paper` |
| `scroll-edge.png` | 88 x 88 | the rollers of a scroll, a border image sliced 22 / 16 | `.wood-scroll` |
| `sign.png` | 600 x 320 | light worn wood, for the main action | `.wood-sign` |
| `plank.png` | 600 x 320 | dark plank, for other actions and frames | `.wood-plank` |

The headings use Jacquard 24 (`public/assets/fonts/jacquard-24/`).
