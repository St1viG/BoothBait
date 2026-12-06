// The head of each boss, cut out of the first `idle` frame for its icon. `box` is
// [x, y, width, height] in the 256 x 256 frame. Change a box, then run `npm run build`.
// `round` ends the cut in a curve; use it where a straight cut through a body would show.
// A boss with no entry (RustRover, shelved) gets no icon.

/** Side of an icon in pixels. */
export const ICON_SIZE = 128

/** Empty border around the head, as a fraction of its longest side. */
export const ICON_MARGIN = 0.04

/** A scrap of the picture smaller than this share of the biggest piece is dropped: sparks, bits of a cloud. */
export const SCRAP = 0.1

/** Colour of the one pixel line drawn around a silhouette, so it shows on a dark background. */
export const SILHOUETTE_EDGE = [195, 155, 255]

export const ICONS = {
  // Three heads side by side, down to the top of the chest logo.
  clion: { box: [46, 54, 166, 76] },
  // The hood and the head under it, above the first coil.
  pycharm: { box: [48, 48, 154, 104] },
  // The hood and face down to the beard, without the staff, the bolts or the clouds.
  webstorm: { box: [96, 40, 80, 88], round: true },
  // The two dragon heads, above the logo between them.
  'intellij-idea': { box: [30, 30, 200, 82] },
}
