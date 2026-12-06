# Venue map

`venue.png` in this folder is drawn behind the pins on the phone map, the venue display and the placement map of the admin panel. Without the file those show a plain grid.

- **Shape:** 16:10, for example 1600 × 1000. Another shape is stretched to fit.
- **No labels or pins in the picture.** The app draws every spot from its map position.
- **Adding or changing it:** commit the file and deploy the frontend again. Then place the spots in the admin panel (POIs → Edit → tap the map).
- Keep it small, under about 500 KB, because phones load it over mobile data.

## The Hub's drawn map

`hub.webp` is the map on the Hub, the screen behind the title menu's doors: the demo's own four realms and the lake, 1200 x 896 (about 220 KB). It is not the venue. To replace it, commit the new picture and set its size and its rooms in `src/features/hub/hubMap.ts`, and its shape in `.hub__map` of `hub.css`. A room is the middle of its floor, where the flag stands, the boss that lives there and whether the name goes below or to the left.

- **Leave the pins and names out of the picture.** The app draws them.
- **Keep the top left corner and the bottom strip quiet:** the "LIVE" box and the news line lie over them.
- A spot beyond the number of rooms is not drawn on the Hub; the venue map shows all of them.

## The compass arrow

To let the arrow on the phone map turn with the player, put `venue.json` beside the picture:

```json
{ "topHeading": 0 }
```

`topHeading` is the compass direction the top of the map faces, in degrees: 0 north, 90 east, 180 south, 270 west. To find it at the venue, open `<address>/map?calibrate` on a phone, tap "Turn the arrow with my compass", face the direction that is up on the map and read the number. Take a few readings in different places; metal and electronics can throw a compass far off.

Without the file the arrow only points as the map is drawn. Compasses need HTTPS on a phone.

