import { Panel } from '../../components/ui/index.ts'
import { ScanButton } from '../../lib/ScanButton.tsx'
import { useGame } from '../../store/index.ts'
import { MenuButton } from './MenuButton.tsx'
import './menu.css'

/** Where START leads. A placeholder until the venue map for phones is made. */
export function MapScreen() {
  const registered = useGame((state) => state.profile !== null)
  return (
    <>
      <h1 className="app__title">Map</h1>
      <div className="menu-map">
        <p>The venue map is coming soon.</p>
      </div>
      <Panel>
        <p className="app__lead">
          {registered
            ? 'Walk to a spot and scan its QR code with your phone camera to fight its boss.'
            : 'New here? Come to the JetBrains booth, scan its QR code with your phone camera, pick a name and fight your first boss.'}
        </p>
      </Panel>
      <ScanButton />
      <MenuButton />
    </>
  )
}
