# Particles

`effects.json` lists the textures and the effects. The player in `frontend/src/components/particles/` loads both by path, so changing them needs no code.

Textures are white shapes on transparency. The player paints each one in the effect's colours, so only its shape matters. Give every SVG a `width` and `height`. These are placeholders until the art style is made.

## Effects

| Name | When |
|---|---|
| `hit` | a correct answer damages the boss |
| `crit` | a critical hit |
| `stack` | an answer chain gains a stack |
| `damage` | a wrong or missed answer hurts the player |
| `death` | the boss kills the player |
| `capture` | a flag is captured |

## Fields

Ranges are `[min, max]`; each particle picks its own value.

| Field | Meaning |
|---|---|
| `count` | particles in one burst |
| `textures` | names from the `textures` list |
| `colors` | `#rrggbb` colours |
| `lifetimeMs` | how long a particle lives; it fades out at the end |
| `speed` | starting speed in CSS pixels per second |
| `angleDeg` | starting direction: 0 is right, 90 is down, 270 is up |
| `size` | width and height in CSS pixels |
| `spinDeg` | rotation in degrees per second |
| `gravity` | downward pull in pixels per second squared; negative makes particles rise |
