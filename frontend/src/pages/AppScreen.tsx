import { BattleScreen } from '../features/battle/index.ts'
import { EmailScreen, ProfileScreen } from '../features/profile/index.ts'
import { RegisterScreen } from '../features/register/index.ts'
import { ResultScreen } from '../features/result/index.ts'
import { JoinScreen, ScanScreen } from '../features/scan/index.ts'
import { LoadingScreen } from './LoadingScreen.tsx'
import { FinishingScreen } from './FinishingScreen.tsx'
import { OfflineScreen } from './OfflineScreen.tsx'
import { ScanEntry } from './ScanEntry.tsx'
import type { Screen } from './screens.ts'
import { WelcomeScreen } from './WelcomeScreen.tsx'

/** Draws one screen of the player app. */
export function AppScreen({ screen, onSkipEmail }: { screen: Screen; onSkipEmail: () => void }) {
  switch (screen.name) {
    case 'loading':
      return <LoadingScreen />
    case 'finishing':
      return <FinishingScreen />
    case 'offline':
      return <OfflineScreen />
    case 'scan-entry':
      return <ScanEntry code={screen.code} />
    case 'welcome':
      return <WelcomeScreen />
    case 'register':
      return <RegisterScreen />
    case 'scan':
      return <ScanScreen />
    case 'join':
      return <JoinScreen />
    case 'battle':
      return <BattleScreen />
    case 'result':
      return <ResultScreen />
    case 'email':
      return <EmailScreen onSkip={onSkipEmail} />
    case 'profile':
      return <ProfileScreen />
  }
}
