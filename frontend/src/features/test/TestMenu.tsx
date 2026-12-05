import { MOCK_POIS } from '../../api/mock/content.ts'
import { Button, Icon, Panel } from '../../components/ui/index.ts'
import '../../lib/app-ui.css'
import { bossName } from '../../lib/bosses.ts'
import { navigate } from '../../pages/router.ts'
import { useGame } from '../../store/index.ts'
import { leaveTestMode } from './testMode.ts'

/** Home in test mode: every spot is a button that does what scanning its QR code does. */
export function TestMenu() {
  const profile = useGame((state) => state.profile)
  if (!profile) return null
  const held = new Set(profile.flags.map((flag) => flag.id))

  return (
    <>
      <h1 className="app__title">Test mode</h1>
      <Panel
        heading={
          <>
            <Icon name="sword" /> Pick a fight
          </>
        }
      >
        <div className="app__stack">
          <p className="app__lead">
            Score {profile.score} · Flags {profile.flags.length}
          </p>
          {MOCK_POIS.map((poi) => (
            <Button key={poi.id} block onClick={() => navigate(`/scan?code=${poi.id}`, { replace: true })}>
              {bossName(poi.bossId)} · {poi.name}
              {held.has(poi.id) && ' (yours)'}
            </Button>
          ))}
        </div>
      </Panel>
      <p className="app-note">No sign-up and no cooldowns. Nothing is saved: reload to start over.</p>
      <Button variant="secondary" block onClick={leaveTestMode}>
        Leave test mode
      </Button>
    </>
  )
}
