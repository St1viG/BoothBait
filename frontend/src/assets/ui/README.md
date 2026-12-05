# UI assets

## Art style: not made yet

Everything here is a plain placeholder. St1viG makes the art style later (decided 2026-12-05). Screens that use the kit pick up the new look without code changes:

| To change | Edit |
|---|---|
| Colours, fonts, spacing, corners, borders | `theme.css` |
| Shape of buttons, panels and health bars | `buttons/`, `panels/`, `bars/` |
| Icons | replace the SVG in `icons/`, keeping its name; only its shape is used, in the colour of the text around it |
| Fonts | `fonts.css` and `public/assets/fonts/` |
| Particles | `public/assets/particles/` |

## Using the kit

```tsx
import { Button, HealthBar, Icon, Panel } from '../../components/ui/index.ts'

<div className="bb-root">
  <HealthBar label="CLion" value={60} max={100} side="boss" />
  <Panel heading="Question">...</Panel>
  <Button variant="danger" block>
    <Icon name="leave" /> Leave fight
  </Button>
</div>
```

Each component imports its own styles. `bb-root` gives a screen the game's background, text colour and font.

New icons are SVG files in `icons/` on a `0 0 24 24` view box, registered in `src/components/ui/icons.ts`.

To see everything, run `npm run dev` and open `/kit.html`.
