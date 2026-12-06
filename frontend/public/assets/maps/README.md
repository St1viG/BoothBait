# Venue map

`venue.png` in this folder is drawn behind the pins on the phone map, the venue display and the placement map of the admin panel. Without the file those show a plain grid.

- **Shape:** 16:10, for example 1600 × 1000. Another shape is stretched to fit.
- **No labels or pins in the picture.** The app draws every spot from its map position.
- **Adding or changing it:** commit the file and deploy the frontend again. Then place the spots in the admin panel (POIs → Edit → tap the map).
- Keep it small, under about 500 KB, because phones load it over mobile data.
