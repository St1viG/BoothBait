/// <reference types="vite/client" />

/** The build-time settings the app reads. Each is optional; see the README's "Running it". */
interface ImportMetaEnv {
  /** `1` makes the player app use the in-browser mock server unless the URL says `?mock=0`. */
  readonly VITE_MOCK?: string
  /** The API's origin when the frontend is hosted apart from it. Empty: the page's own origin. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
