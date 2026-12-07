/// <reference types="vite/client" />

/** The build-time settings the app reads. Each is optional; see the README's "Running it". */
interface ImportMetaEnv {
  /** `1` makes the player app use the in-browser mock server unless the URL says `?mock=0`. */
  readonly VITE_MOCK?: string
  /** The API's origin when the frontend is hosted apart from it. Empty: the page's own origin. */
  readonly VITE_API_URL?: string
  /** `online` builds the online demo: tap a spot to fight, register with a name, no scanner. */
  readonly VITE_GAME_MODE?: string
  /** The OAuth client id of Google's sign-in button, in the online demo. Empty: no saving with Google. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
