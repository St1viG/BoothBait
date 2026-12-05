import type { AdminBackend } from './mockAdmin.ts'

/** What every admin panel gets: the backend, and what to do when the session has expired. */
export interface PanelProps {
  api: AdminBackend
  onUnauthorized: () => void
}
