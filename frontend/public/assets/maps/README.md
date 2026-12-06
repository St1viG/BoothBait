# Venue map

`venue.png` in this folder is drawn behind the pins on the phone map, the venue display and the placement map of the admin panel. Without the file those show a plain grid.

- **Shape:** 16:10, for example 1600 × 1000. Another shape is stretched to fit.
- **No labels or pins in the picture.** The app draws every spot from its map position.
- **Adding or changing it:** commit the file and deploy the frontend again. Then place the spots in the admin panel (POIs → Edit → tap the map).
- Keep it small, under about 500 KB, because phones load it over mobile data.

## The compass arrow

To let the arrow on the phone map turn with the player, put `venue.json` beside the picture:

```json
{ "topHeading": 0 }
```

`topHeading` is the compass direction the top of the map faces, in degrees: 0 north, 90 east, 180 south, 270 west. To find it at the venue, open `<address>/map?calibrate` on a phone, tap "Turn the arrow with my compass", face the direction that is up on the map and read the number. Take a few readings in different places; metal and electronics can throw a compass far off.

Without the file the arrow only points as the map is drawn. Compasses need HTTPS on a phone.

