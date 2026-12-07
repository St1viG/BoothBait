import { Button, Icon, Panel } from '../../components/ui/index.ts'
import '../../lib/app-ui.css'
import { navigate } from '../../pages/router.ts'
import { useGame } from '../../store/index.ts'
import { SaveWithGoogle } from './SaveWithGoogle.tsx'

/** The online demo's question after the first fight: save the account with Google, or later from the Camp. */
export function SaveScreen({ onSkip }: { onSkip: () => void }) {
  const username = useGame((state) => state.profile?.username)
  return (
    <>
      <Panel
        heading={
          <>
            <Icon name="trophy" /> Nice first fight{username ? `, ${username}` : ''}!
          </>
        }
      >
        <div className="app__stack">
          <p className="app__lead">Save your progress with Google to keep your name, points and flags, and to play on from another device.</p>
          <SaveWithGoogle onSaved={() => navigate('/hub', { replace: true })} />
        </div>
      </Panel>
      <Button variant="secondary" block onClick={onSkip}>
        Later
      </Button>
    </>
  )
}
