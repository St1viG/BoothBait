# Speech bubbles

Empty bubbles for what a boss says in the fight, in `public/assets/bubbles/`. Three styles (`speech`, `cloud`, `shout`), four sizes (`S`, `M`, `L`, `XL`) and five tails (`bottom-left`, `bottom-right`, `top-left`, `top-right`, `notail`), named `bubble-<style>-<size>-<tail>.png`.

`bubbles.json` has each picture's size and the box its text goes in, `[x, y, width, height]` in the picture's own pixels. The fight screen draws the bubbles (`src/features/battle/BossBubble.tsx`) and the lines are in `src/lib/taunts.ts`.
