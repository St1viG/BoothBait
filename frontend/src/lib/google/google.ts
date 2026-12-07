import { usesMock } from '../../api/index.ts'
import { isOnline } from '../mode.ts'

/** The OAuth client id of Google's sign-in button, from `VITE_GOOGLE_CLIENT_ID`. */
export function googleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim()
}

/**
 * Whether a player can save their account with Google: only in the online demo, and only with a client
 * id, or on the mock, whose stand-in button needs none.
 */
export function googleEnabled(): boolean {
  return isOnline() && (googleClientId() !== '' || usesMock())
}

/** The part of Google Identity Services the button uses. */
interface GoogleIdentity {
  initialize(options: { client_id: string; callback: (response: { credential: string }) => void; ux_mode?: 'popup' }): void
  renderButton(parent: HTMLElement, options: { theme?: string; size?: string; text?: string; shape?: string; width?: number; logo_alignment?: string }): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentity } }
  }
}

const SCRIPT = 'https://accounts.google.com/gsi/client'

let loading: Promise<GoogleIdentity> | null = null
/** Who gets the next credential: the button on screen. Google is initialized once per page. */
let receiver: ((credential: string) => void) | null = null

/** Loads Google's script once, and initializes it for this page's client. */
export function loadGoogle(): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((done, fail) => {
    const ready = () => {
      const identity = window.google?.accounts?.id
      if (!identity) return fail(new Error('Google sign-in did not load'))
      identity.initialize({ client_id: googleClientId(), callback: ({ credential }) => receiver?.(credential), ux_mode: 'popup' })
      done(identity)
    }
    if (window.google?.accounts?.id) return ready()
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = ready
    script.onerror = () => fail(new Error('Google sign-in could not load'))
    document.head.append(script)
  }).catch((failure: unknown) => {
    // A later button may try again, after a network hiccup.
    loading = null
    throw failure
  })
  return loading
}

/** Sends Google's next credential to `handler`, until the returned function is called. */
export function receiveCredential(handler: (credential: string) => void): () => void {
  receiver = handler
  return () => {
    if (receiver === handler) receiver = null
  }
}
