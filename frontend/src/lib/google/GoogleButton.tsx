import { useEffect, useRef, useState } from 'react'
import { usesMock } from '../../api/index.ts'
import { Button } from '../../components/ui/index.ts'
import { loadGoogle, receiveCredential } from './google.ts'
import './google.css'

/** The account the mock's stand-in button signs in with, so that a second device finds the first one's player. */
export const MOCK_GOOGLE_CREDENTIAL = 'mock:google-tester'

/**
 * Google's own "Sign in with Google" button, which hands the page a credential for the server to check.
 * Google's script is loaded only when the button shows. On the mock, a stand-in button sends a fake
 * credential instead, so that no test talks to Google.
 */
export function GoogleButton({ text, onCredential, disabled = false }: { text: 'signin_with' | 'continue_with'; onCredential: (credential: string) => void; disabled?: boolean }) {
  const mock = usesMock()
  const slot = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  // The latest handler, without rendering Google's button again each time it changes.
  const handler = useRef(onCredential)
  useEffect(() => {
    handler.current = onCredential
  })

  useEffect(() => {
    if (mock) return
    let live = true
    const stop = receiveCredential((credential) => handler.current(credential))
    loadGoogle().then(
      (google) => {
        if (!live || !slot.current) return
        slot.current.replaceChildren()
        google.renderButton(slot.current, { theme: 'outline', size: 'large', shape: 'pill', text, width: 280, logo_alignment: 'left' })
      },
      () => live && setFailed(true),
    )
    return () => {
      live = false
      stop()
    }
  }, [mock, text])

  if (mock) {
    return (
      <Button variant="secondary" block disabled={disabled} onClick={() => onCredential(MOCK_GOOGLE_CREDENTIAL)}>
        {text === 'signin_with' ? 'Sign in with Google' : 'Continue with Google'} (mock)
      </Button>
    )
  }
  if (failed) {
    return (
      <p className="google-button__failed" role="alert">
        Google sign-in could not load. Check the connection and open this page again.
      </p>
    )
  }
  return <div className="google-button" ref={slot} aria-busy={disabled} data-disabled={disabled} />
}
