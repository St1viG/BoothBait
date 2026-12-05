import { Icon, Panel } from '../components/ui/index.ts'
import { ScanButton } from '../lib/ScanButton.tsx'

/** Shown to someone who opened the app without scanning a code and has not registered. */
export function WelcomeScreen() {
  return (
    <>
      <h1 className="app__title">BoothBait</h1>
      <Panel heading="Capture the flags">
        <div className="app__stack">
          <p className="app__lead">
            Walk around the venue, scan the QR code at a spot and beat its JetBrains boss in a quiz to capture the flag.
          </p>
          <p className="app__lead">
            <Icon name="qr" /> New here? Come to our booth, scan its QR code with your phone camera, pick a name and fight
            your first boss.
          </p>
        </div>
      </Panel>
      <ScanButton />
    </>
  )
}
