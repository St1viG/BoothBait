# Fonts

Both are variable fonts under the SIL Open Font License 1.1; each folder holds its `OFL.txt`. Keep the licence next to the font.

| Folder | Family | Used for | Source |
|---|---|---|---|
| `pixelify-sans/` | Pixelify Sans | titles, buttons, labels | npm `@fontsource-variable/pixelify-sans` 5.3.0 |
| `jetbrains-mono/` | JetBrains Mono | questions, code, body text | npm `@fontsource-variable/jetbrains-mono` 5.3.0 |

Only the Latin, Latin Extended and Cyrillic subsets are included, so a phone downloads just the ones its text needs. The `@font-face` rules are in `frontend/src/assets/ui/fonts.css`.
