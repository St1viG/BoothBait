import { LoadingScreen } from './LoadingScreen.tsx'
import { OfflineScreen } from './OfflineScreen.tsx'
import { Placeholder } from './Placeholder.tsx'
import { ScanEntry } from './ScanEntry.tsx'
import type { Screen } from './screens.ts'
import { WelcomeScreen } from './WelcomeScreen.tsx'

/** Draws one screen. The feature screens (FE3 to FE7) are plugged in here. */
export function AppScreen({ screen, onSkipEmail }: { screen: Screen; onSkipEmail: () => void }) {
  switch (screen.name) {
    case 'loading':
      return <LoadingScreen />
    case 'offline':
      return <OfflineScreen />
    case 'scan-entry':
      return <ScanEntry code={screen.code} />
    case 'welcome':
      return <WelcomeScreen />
    case 'register':
      return <Placeholder name="Register" />
    case 'scan':
      return <Placeholder name="Scan result" />
    case 'join':
      return <Placeholder name="Joining a fight" />
    case 'battle':
      return <Placeholder name="Battle" />
    case 'result':
      return <Placeholder name="Result" />
    case 'email':
      return <Placeholder name={`Email (${onSkipEmail.name})`} />
    case 'profile':
      return <Placeholder name="Profile" />
  }
}
