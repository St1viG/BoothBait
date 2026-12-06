import { type ReactNode, Suspense } from 'react'
import { CampScreen } from '../features/camp/index.ts'
import { DungeonsScreen } from '../features/dungeons/index.ts'
import { HubScreen } from '../features/hub/index.ts'
import { HowToPlayScreen, HubButton, LeaderboardScreen, MapScreen, MenuButton, TitleMenu } from '../features/menu/index.ts'
import { RegisterScreen } from '../features/register/index.ts'
import { JoinScreen, ScanScreen } from '../features/scan/index.ts'
import { BattleScreen, EmailScreen, ProfileScreen, ResultScreen, ScannerScreen } from './lazyScreens.ts'
import { LoadingScreen } from './LoadingScreen.tsx'
import { FinishingScreen } from './FinishingScreen.tsx'
import { OfflineScreen } from './OfflineScreen.tsx'
import { ScanEntry } from './ScanEntry.tsx'
import { ScreenBoundary, ScreenPending } from './ScreenBoundary.tsx'
import type { Screen } from './screens.ts'

const ignore = () => {}

/**
 * Draws one screen of the player app. The fight, the result, the email prompt, the profile and the
 * scanner are loaded when they are first needed (`onPending` says when the player waits for that), and
 * the fight's files are fetched ahead of time, during the join countdown.
 */
export function AppScreen({
  screen,
  home,
  onSkipEmail,
  onPending = ignore,
}: {
  screen: Screen
  /** Shown instead of the title menu, the hub and the map: the place to pick the next fight. */
  home?: ReactNode
  onSkipEmail: () => void
  onPending?: (pending: boolean) => void
}) {
  return (
    // A new screen starts with a fresh boundary, so one failure does not block the next screen.
    <ScreenBoundary key={screen.name}>
      <Suspense fallback={<ScreenPending onPending={onPending} />}>
        <ScreenOf screen={screen} home={home} onSkipEmail={onSkipEmail} />
      </Suspense>
    </ScreenBoundary>
  )
}

function ScreenOf({ screen, home, onSkipEmail }: { screen: Screen; home?: ReactNode; onSkipEmail: () => void }) {
  switch (screen.name) {
    case 'loading':
      return <LoadingScreen />
    case 'finishing':
      return <FinishingScreen />
    case 'offline':
      return <OfflineScreen />
    case 'scan-entry':
      return <ScanEntry code={screen.code} />
    case 'menu':
      return home ?? <TitleMenu />
    case 'hub':
      return home ?? <HubScreen />
    case 'dungeons':
      return home ?? <DungeonsScreen />
    case 'map':
      return home ?? <MapScreen />
    case 'camp':
      return <CampScreen />
    case 'how-to-play':
      return <HowToPlayScreen />
    case 'leaderboard':
      return <LeaderboardScreen />
    case 'scanner':
      return <ScannerScreen />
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
      return (
        <>
          <ProfileScreen />
          <HubButton />
          <MenuButton />
        </>
      )
  }
}
