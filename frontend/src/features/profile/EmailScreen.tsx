import { Button, Icon, Panel } from '../../components/ui/index.ts'
import '../../lib/app-ui.css'
import { navigate } from '../../pages/router.ts'
import { useGame } from '../../store/index.ts'
import { EmailForm } from './EmailForm.tsx'

/** Asked once after the first fight, whatever the score. The player can answer later from their profile. */
export function EmailScreen({ onSkip }: { onSkip: () => void }) {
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
          <p className="app__lead">Leave your email so we can reach you if you win a prize at the end of the event.</p>
          {/* The profile says that the address was saved. */}
          <EmailForm onSaved={() => navigate('/profile', { replace: true })} />
        </div>
      </Panel>
      <Button variant="secondary" block onClick={onSkip}>
        Later
      </Button>
    </>
  )
}
