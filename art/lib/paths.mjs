import { fileURLToPath } from 'node:url'

/** Where single frame PNGs are dropped. */
export const FRAMES_DIR = fileURLToPath(new URL('../frames', import.meta.url))

/** Where the packed sheets go, to be shipped with the frontend. */
export const SPRITES_DIR = fileURLToPath(new URL('../../frontend/public/assets/sprites', import.meta.url))
