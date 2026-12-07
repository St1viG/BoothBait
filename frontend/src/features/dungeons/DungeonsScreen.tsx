import { Logo, logoForBoss } from '../../components/logo/index.ts'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { usePolled } from '../../hooks/usePolled.ts'
import { loadScannerChunk, warm } from '../../lib/screenChunks.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import type { POI, Profile } from '../../types/index.ts'
import { BossPortrait, SpotAction } from '../hub/HubScreen.tsx'
import { isSealed, shownName } from '../hub/hubView.ts'
import { PlayerBar } from '../hub/PlayerBar.tsx'
import { MenuLink } from '../menu/MenuLink.tsx'
import { rowKind, rowLine, sortRows } from './dungeonsView.ts'
import './dungeons.css'
import { isOnline } from '../../lib/mode.ts'

/** Where each row's parchment is cut from, and how it leans, so no two look the same. */
const PAPER = ['-30px -80px', '-250px -200px', '-60px -300px', '-330px -40px', '-180px -460px', '-120px -140px']
const TILT = [-0.6, 0.5, 0.7, -0.5, 0.3, -0.4]
const scaled = (position: string) =>
  position
    .split(' ')
    .map((part) => `calc(${parseInt(part, 10)} * var(--wood-u))`)
    .join(' ')

function DungeonRow({ poi, profile, index, here }: { poi: POI; profile: Profile | null; index: number; here: boolean }) {
  const kind = rowKind(poi, profile)
  const name = shownName(poi, profile)
  const taken = kind === 'open' && poi.holder !== null && poi.capturable
  return (
    <li
      className={`dungeon wood-dog ${kind === 'sealed' ? 'wood-paper-old' : 'wood-paper'}`}
      data-kind={kind}
      style={{ transform: `rotate(${TILT[index % TILT.length]}deg)`, backgroundPosition: scaled(PAPER[index % PAPER.length]!) }}
    >
      {taken ? <span className="wood-tack" style={{ left: 'calc(50% - 7px)', top: 4 }} /> : <span className="wood-nail" style={{ left: 'calc(50% - 5px)', top: 4 }} />}
      {kind === 'sealed' ? (
        <span className="wood-seal dungeon__seal" aria-hidden="true">
          <PixelIcon name="lock" size={16} color="#f6cdb0" />
        </span>
      ) : (
        <BossPortrait poi={poi} sealed={isSealed(poi, profile)} size={52} />
      )}
      <div className="dungeon__text">
        {/* The whole row opens the venue map with the way to this spot; the action beside it stays its own link. */}
        <MenuLink href={`/map?spot=${encodeURIComponent(poi.id)}`} className="dungeon__open" aria-label={`${name}: show the way there`}>
          <strong>{name}</strong>
        </MenuLink>
        <span className="dungeon__line" data-taken={taken}>
          {rowLine(poi, profile)}
        </span>
        {(poi.hint || here) && (
          <span className="dungeon__hint">
            {here && <span className="wood-lbl wood-red dungeon__here">You are here</span>}
            {poi.hint}
          </span>
        )}
      </div>
      {kind !== 'sealed' && logoForBoss(poi.boss?.id) && <Logo kind={logoForBoss(poi.boss?.id)!} material="stamp" size={30} tilt={10} className="dungeon__stamp" />}
      <div className="dungeon__action">
        {/* At the venue a sealed dungeon is found by walking to it; online, its boss stays hidden but the button is there. */}
        {kind === 'sealed' && !isOnline() ? <span className="wood-lbl">sealed</span> : <SpotAction poi={poi} playerId={profile?.id} sign />}
      </div>
    </li>
  )
}

/** Every spot of the venue as a list: its boss once faced, who holds its flag, and where to find it. */
export function DungeonsScreen() {
  const actions = useGameActions()
  const profile = useGame((state) => state.profile)
  const lastSpot = useGame((state) => state.lastSpot)
  const { data: venue, error, load } = usePolled(actions.venue)

  return (
    <div className="dungeons">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/assets/backgrounds/victory.png" />
        <img className="dungeons__art" src="/assets/backgrounds/victory.gif" alt="" width="270" height="480" />
      </picture>
      <PlayerBar profile={profile} venue={venue} />

      <div className="wood-board dungeons__board">
        <div className="wood-plank dungeons__beam" aria-hidden="true">
          <span className="wood-nail" style={{ left: 24, top: 8 }} />
          <span className="wood-nail" style={{ right: 24, top: 8 }} />
        </div>
        <div className="wood-sign dungeons__sign">
          <span className="wood-nail" style={{ left: 10, top: 10 }} />
          <span className="wood-nail" style={{ right: 10, top: 10 }} />
          <span className="wood-nail" style={{ left: 10, bottom: 14 }} />
          <span className="wood-nail" style={{ right: 10, bottom: 14 }} />
          <h1 className="wood-hd">Dungeons</h1>
        </div>

        {venue ? (
          venue.pois.length > 0 ? (
            <ol className="dungeons__list" aria-label="Dungeons">
              {sortRows(venue.pois, profile).map((poi, index) => (
                <DungeonRow key={poi.id} poi={poi} profile={profile} index={index} here={poi.id === lastSpot?.poiId} />
              ))}
            </ol>
          ) : (
            <p className="wood-paper dungeons__note">No dungeons yet.</p>
          )
        ) : (
          <div className="wood-paper dungeons__note">
            {error ? (
              <>
                <p className="wood-red" role="alert">
                  {error}
                </p>
                <button type="button" className="wood-btn wood-plank dungeons__retry" onClick={load}>
                  Try again
                </button>
              </>
            ) : (
              <p role="status">Loading the dungeons…</p>
            )}
          </div>
        )}
        <p className="dungeons__tip">
          {isOnline()
            ? profile
              ? 'Tap a dungeon’s button to fight its boss. Its boss shows once you have faced it.'
              : 'New here? Pick a name, then tap a dungeon’s button to fight.'
            : profile
              ? 'Tap a dungeon to see the way there. Its boss shows once you have faced it.'
              : 'New here? Scan the registration code at the JetBrains booth, or the first rune stone you find.'}
        </p>
        <nav className="dungeons__nav" data-scanner={!isOnline()} aria-label="Shortcuts">
          {!isOnline() && (
            <MenuLink href="/scanner" className="wood-btn wood-sign dungeons__scan" onPointerDown={() => warm(loadScannerChunk)}>
              <PixelIcon name="qr" size={28} />
              Scan rune
            </MenuLink>
          )}
          <MenuLink href="/hub" className="wood-btn wood-plank dungeons__hub" aria-label="Hub">
            <PixelIcon name="hub" size={34} />
          </MenuLink>
        </nav>
      </div>
    </div>
  )
}
