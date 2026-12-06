# Fonts

All are under the SIL Open Font License 1.1; each folder holds its `OFL.txt`. Pixelify Sans and JetBrains Mono are variable fonts, Silkscreen and Jacquard 24 have the regular weight only. Keep the licence next to the font.

| Folder | Family | Used for | Source |
|---|---|---|---|
| `pixelify-sans/` | Pixelify Sans | titles, buttons, labels | npm `@fontsource-variable/pixelify-sans` 5.3.0 |
| `jetbrains-mono/` | JetBrains Mono | questions, code, body text | npm `@fontsource-variable/jetbrains-mono` 5.3.0 |
| `jacquard-24/` | Jacquard 24 | blackletter headings of the wood and parchment screens | npm `@fontsource/jacquard-24` 5.3.0 |
| `silkscreen/` | Silkscreen | small labels of the title menu and the fight screen | npm `@fontsource/silkscreen` 5.3.0 |

Only the Latin, Latin Extended and Cyrillic subsets (Silkscreen and Jacquard 24 have no Cyrillic) are included, so a phone downloads just the ones its text needs. The `@font-face` rules are in `frontend/src/assets/ui/fonts.css`.
