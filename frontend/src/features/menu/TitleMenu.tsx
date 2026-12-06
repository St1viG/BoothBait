import { useMuted } from '../../hooks/useSound.ts'
import { soundSupported } from '../../lib/sound.ts'
import { navigate } from '../../pages/router.ts'
import { useGame } from '../../store/index.ts'
import { doorPosition, useDoorEntry } from './doorEntry.ts'
import { MenuLink } from './MenuLink.tsx'
import './menu.css'

/** Pixel icons from the design, drawn on an 11 by 11 grid. */
const ICONS = {
  sound: 'M1 4h2v3H1zM3 3h1v5H3zM4 2h1v7H4zM5 1h1v9H5zM7 4h1v3H7zM8 3h1v1H8zM8 7h1v1H8zM9 2h1v1H9zM9 8h1v1H9zM10 3h1v5h-1z',
  mute: 'M1 4h2v3H1zM3 3h1v5H3zM4 2h1v7H4zM5 1h1v9H5zM7 4h1v1H7zM8 5h1v1H8zM9 6h1v1H9zM9 4h1v1H9zM7 6h1v1H7z',
  player: 'M4 1h3v1h1v3H7v1H4V5H3V2h1zM2 7h7v1h1v3H1V8h1z',
}

function PixelIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg width="22" height="22" viewBox="0 0 11 11" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

function SoundButton() {
  const [muted, toggle] = useMuted()
  if (!soundSupported()) return null
  return (
    <button type="button" className="title-menu__square" aria-label="Sound effects" aria-pressed={!muted} onClick={toggle}>
      <PixelIcon name={muted ? 'mute' : 'sound'} />
    </button>
  )
}

/**
 * The home screen of the phone app: the dungeon's doors, with the name of the game on the sign above
 * them. START opens the doors and walks through them to the Hub.
 */
export function TitleMenu() {
  const registered = useGame((state) => state.profile !== null)
  const door = useDoorEntry()
  const leaving = door.phase !== 'closed'

  function start() {
    // Whoever asked for less motion goes straight to the Hub.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) navigate('/hub')
    else door.open()
  }

  return (
    <div className="title-menu" data-door={door.phase}>
      <div className="title-menu__frame">
        {/* The picture, the doors and the sign's text share this box, so they stay in place at every screen size. */}
        <div className="title-menu__stage">
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet="/assets/backgrounds/title-still.png" />
            <img className="title-menu__art" src="/assets/backgrounds/title.webp" alt="" width="270" height="480" />
          </picture>
          <div className="title-menu__door" data-frame={door.frame} style={{ backgroundPosition: doorPosition(door.frame) }} />
          <div className="title-menu__sign">
            <h1>
              DUNGEON <br />
              MASTER
            </h1>
          </div>
        </div>

        <div className="title-menu__top" inert={leaving}>
          <p className="title-menu__label">JetBrains booth quest</p>
          <div className="title-menu__tools">
            {registered && (
              <MenuLink href="/profile" className="title-menu__square" aria-label="My profile">
                <PixelIcon name="player" />
              </MenuLink>
            )}
            <SoundButton />
          </div>
        </div>

        <div className="title-menu__bottom" inert={leaving}>
          <MenuLink href="/hub" className="title-menu__button title-menu__button--start" onFollow={start}>
            <svg width="22" height="26" viewBox="0 0 6 7" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M0 0h2v1h1v1h1v1h1v1h-1v1h-1v1H2v1H0z" />
            </svg>
            START
          </MenuLink>
          <nav className="title-menu__pair" aria-label="More">
            <MenuLink href="/how-to-play" className="title-menu__button">
              How to play
            </MenuLink>
            <MenuLink href="/leaderboard" className="title-menu__button">
              Leaderboard
            </MenuLink>
          </nav>
          <p className="title-menu__hint">
            Find the rune stones around the venue. <br />
            Scan one to wake its boss.
          </p>
        </div>

        <div className="title-menu__fade" />
      </div>
    </div>
  )
}
