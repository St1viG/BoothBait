import { useState } from 'react'
import { Button, Panel } from '../../components/ui/index.ts'
import { ScanButton } from '../../lib/ScanButton.tsx'
import { useGame, useGameActions } from '../../store/index.ts'
import { PlayerMap } from '../map/index.ts'
import { MenuButton } from './MenuButton.tsx'
import { clockTime, spotStatus } from './spots.ts'
import { usePolled } from './usePolled.ts'
import './menu.css'

/** Where START leads: the venue, every spot with the way to it, and where the player last scanned. */
export function MapScreen() {
  const actions = useGameActions()
  const playerId = useGame((state) => state.profile?.id)
  const lastSpot = useGame((state) => state.lastSpot)
  const { data: pois, error, load } = usePolled(actions.pois)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const here = pois?.find((poi) => poi.id === lastSpot?.poiId)

  return (
    <>
      <h1 className="app__title">Map</h1>
      {pois ? (
        <>
          <PlayerMap pois={pois} hereId={here?.id ?? null} chosenId={chosenId} onChoose={setChosenId} />
          <p className="app__lead" role="status">
            {here && lastSpot ? `You were at ${here.name} (scanned at ${clockTime(lastSpot.at)}).` : 'Scan a spot’s QR code and the map shows where you are.'}
          </p>
          <ol className="menu-spots" aria-label="Spots">
            {pois.map((poi, index) => (
              <li key={poi.id}>
                <button type="button" className="menu-spot" aria-pressed={poi.id === chosenId} onClick={() => setChosenId(poi.id)}>
                  <span className="menu-spot__number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="menu-spot__text">
                    <strong>
                      {poi.name}
                      {poi.id === here?.id && <em className="menu-spot__here">you were here</em>}
                    </strong>
                    <span className="menu-spot__status">{spotStatus(poi, playerId)}</span>
                    {poi.hint && <span>{poi.hint}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <Panel>
          {error ? (
            <div className="app__stack">
              <p className="app__error" role="alert">
                {error}
              </p>
              <Button block onClick={load}>
                Try again
              </Button>
            </div>
          ) : (
            <p className="app__lead" role="status">
              Loading the map…
            </p>
          )}
        </Panel>
      )}
      <Panel>
        <p className="app__lead">
          {playerId
            ? 'Walk to a spot and scan its QR code with your phone camera to fight its boss.'
            : 'New here? Come to the JetBrains booth, scan its QR code with your phone camera, pick a name and fight your first boss.'}
        </p>
      </Panel>
      <ScanButton />
      <MenuButton />
    </>
  )
}
