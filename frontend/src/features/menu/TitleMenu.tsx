import { useMuted } from '../../hooks/useSound.ts'
import { Logo } from '../../components/logo/index.ts'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { soundSupported } from '../../lib/sound.ts'
import { navigate } from '../../pages/router.ts'
import { doorPosition, useDoorEntry } from './doorEntry.ts'
import { MenuLink } from './MenuLink.tsx'
import './menu.css'
import { isOnline } from '../../lib/mode.ts'

function SoundButton() {
  const [muted, toggle] = useMuted()
  if (!soundSupported()) return null
  return (
    <button type="button" className="wood-btn wood-plank title-menu__square" aria-label="Sound effects" aria-pressed={!muted} onClick={toggle}>
      <PixelIcon name={muted ? 'mute' : 'sound'} size={22} />
    </button>
  )
}

/**
 * The home screen of the phone app: the dungeon's doors, with the name of the game on the sign above
 * them. START opens the doors and walks through them to the Hub.
 */
export function TitleMenu() {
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
            <h1 className="wood-hd">
              Dungeon <br />
              Master
            </h1>
          </div>
        </div>

        <div className="title-menu__top" inert={leaving}>
          <p className="wood-paper wood-dog title-menu__label">
            <Logo kind="jetbrains" material="stamp" size={26} tilt={-6} className="title-menu__stamp" />
            {isOnline() ? 'JetBrains dungeon quest' : 'JetBrains booth quest'}
          </p>
          <SoundButton />
        </div>

        <div className="title-menu__bottom" inert={leaving}>
          {/* The beam across the screen, and START hanging from it on two ropes. */}
          <div className="title-menu__post">
            <div className="wood-plank title-menu__beam" aria-hidden="true">
              <span className="wood-nail" style={{ left: 38, top: 8 }} />
              <span className="wood-nail" style={{ left: '28%', top: 8 }} />
              <span className="wood-nail" style={{ right: '28%', top: 8 }} />
              <span className="wood-nail" style={{ right: 38, top: 8 }} />
            </div>
            <div className="wood-swing title-menu__hang">
              <span className="wood-rope" style={{ left: '18%', top: 0, height: 34 }} />
              <span className="wood-rope" style={{ right: '18%', top: 0, height: 34 }} />
              <MenuLink href="/hub" className="wood-btn wood-sign title-menu__start" onFollow={start}>
                <span className="wood-nail" style={{ left: 'calc(18% - 3px)', top: 8 }} />
                <span className="wood-nail" style={{ right: 'calc(18% - 3px)', top: 8 }} />
                <PixelIcon name="play" size={22} />
                START
              </MenuLink>
            </div>
          </div>
          <nav className="title-menu__pair" aria-label="More">
            <MenuLink href="/how-to-play" className="wood-btn wood-plank title-menu__button" style={{ backgroundPosition: 'calc(-40 * var(--wood-u)) calc(-20 * var(--wood-u))' }}>
              How to play
            </MenuLink>
            <MenuLink href="/leaderboard" className="wood-btn wood-plank title-menu__button" style={{ backgroundPosition: 'calc(-330 * var(--wood-u)) calc(-150 * var(--wood-u))' }}>
              Leaderboard
            </MenuLink>
          </nav>
          {isOnline() ? (
            <p className="wood-paper wood-scroll title-menu__hint">
              Pick a dungeon on the Hub. <br />
              Tap it to wake its boss.
              <small className="title-menu__credit">Made for a JetBrains hackathon. Not an official JetBrains product.</small>
            </p>
          ) : (
            <p className="wood-paper wood-scroll title-menu__hint">
              Find the rune stones around the venue. <br />
              Scan one to wake its boss.
            </p>
          )}
        </div>

        <div className="title-menu__fade" />
      </div>
    </div>
  )
}
