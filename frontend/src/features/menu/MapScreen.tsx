import { useRef, useState } from 'react'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { usePolled } from '../../hooks/usePolled.ts'
import { loadScannerChunk, warm } from '../../lib/screenChunks.ts'
import { usePath } from '../../pages/router.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import { PlayerMap, SpotGuide } from '../map/index.ts'
import { MenuLink } from './MenuLink.tsx'
import { clockTime, spotOfPath, spotStatus } from './spots.ts'
import '../map/mapPage.css'
import { isOnline } from '../../lib/mode.ts'

/**
 * The venue map: every spot with the way to it, and where the player last scanned. The Dungeons open
 * it on one spot (`/map?spot=<id>`), and the arrow points there.
 */
export function MapScreen() {
  const actions = useGameActions()
  const playerId = useGame((state) => state.profile?.id)
  const lastSpot = useGame((state) => state.lastSpot)
  const { data: pois, error, load } = usePolled(actions.pois)
  const path = usePath()
  const [picked, setPicked] = useState<string | null>(null)
  const chosenId = picked ?? spotOfPath(path)
  const here = pois?.find((poi) => poi.id === lastSpot?.poiId)
  const chosen = pois?.find((poi) => poi.id === chosenId)
  // `/map?calibrate` is for whoever sets up the venue; see `public/assets/maps/README.md`.
  const calibrating = path.includes('calibrate')
  const top = useRef<HTMLDivElement>(null)

  /** A spot picked far down the list brings the map and the arrow back into view. */
  function chooseFromList(poiId: string) {
    setPicked(poiId)
    top.current?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div className="wood-board map-page">
      <header className="map-page__top">
        <MenuLink href="/dungeons" className="wood-btn wood-plank map-page__back" aria-label="Back to the dungeons">
          <PixelIcon name="back" size={18} />
        </MenuLink>
        <div className="wood-paper wood-scroll map-page__title">
          <h1 className="wood-hd">Map</h1>
        </div>
      </header>

      {pois ? (
        <>
          <div className="map-page__stack" ref={top}>
            <div className="wood-paper map-page__frame">
              <span className="wood-nail" style={{ left: 5, top: 5 }} />
              <span className="wood-nail" style={{ right: 5, top: 5 }} />
              <span className="wood-nail" style={{ left: 5, bottom: 5 }} />
              <span className="wood-nail" style={{ right: 5, bottom: 5 }} />
              <PlayerMap pois={pois} hereId={here?.id ?? null} chosenId={chosenId} onChoose={setPicked} />
            </div>
            <p className="map-page__where" role="status">
              {here && lastSpot
                ? `You were at ${here.name} (${isOnline() ? 'fought' : 'scanned'} at ${clockTime(lastSpot.at)}).`
                : isOnline()
                  ? 'Fight at a spot and the map shows where you were.'
                  : 'Scan a spot’s QR code and the map shows where you are.'}
            </p>
            <SpotGuide from={here ?? null} to={chosen ?? null} calibrating={calibrating} />
          </div>
          <ol className="map-page__spots" aria-label="Spots">
            {pois.map((poi, index) => (
              <li key={poi.id}>
                <button
                  type="button"
                  className="wood-paper map-page__spot"
                  aria-pressed={poi.id === chosenId}
                  onClick={() => chooseFromList(poi.id)}
                  style={{ backgroundPosition: `calc(${-40 - index * 70} * var(--wood-u)) calc(${-60 - index * 90} * var(--wood-u))` }}
                >
                  <span className="wood-seal map-page__number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="map-page__text">
                    <strong>
                      {poi.name}
                      {poi.id === here?.id && <em className="wood-lbl wood-red map-page__here">you were here</em>}
                    </strong>
                    <span className="map-page__status">{spotStatus(poi, playerId)}</span>
                    {poi.hint && <span className="map-page__hint">{poi.hint}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <div className="wood-paper map-page__note">
          {error ? (
            <>
              <p className="wood-red" role="alert">
                {error}
              </p>
              <button type="button" className="wood-btn wood-plank map-page__retry" onClick={load}>
                Try again
              </button>
            </>
          ) : (
            <p role="status">Loading the map…</p>
          )}
        </div>
      )}

      <p className="map-page__tip">
        {isOnline()
          ? playerId
            ? 'Fight a spot’s boss from the Hub or the Dungeons.'
            : 'New here? Pick a name, then fight a spot’s boss from the Hub.'
          : playerId
            ? 'Walk to a spot and scan its rune stone to fight its boss.'
            : 'New here? Scan the registration code at the JetBrains booth, or the first boss you find, and pick a name.'}
      </p>
      <nav className="map-page__nav" aria-label="Shortcuts">
        {isOnline() ? (
          <MenuLink href="/hub" className="wood-btn wood-sign map-page__scan">
            <PixelIcon name="hub" size={26} />
            To the Hub
          </MenuLink>
        ) : (
          <MenuLink href="/scanner" className="wood-btn wood-sign map-page__scan" onPointerDown={() => warm(loadScannerChunk)}>
            <PixelIcon name="qr" size={26} />
            Scan a rune stone
          </MenuLink>
        )}
      </nav>
    </div>
  )
}
