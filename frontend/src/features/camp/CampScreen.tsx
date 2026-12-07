import { type KeyboardEvent, useRef, useState } from 'react'
import { PixelIcon, type PixelIconName } from '../../components/ui/PixelIcon.tsx'
import { usePolled } from '../../hooks/usePolled.ts'
import { REDUCED_MOTION } from '../../hooks/useMediaQuery.ts'
import { loadScannerChunk, warm } from '../../lib/screenChunks.ts'
import { navigate, usePath } from '../../pages/router.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import type { Profile } from '../../types/index.ts'
import { BACKDROP_STILL_URL, BACKDROP_URL } from '../battle/sprites.ts'
import { MenuLink } from '../menu/MenuLink.tsx'
import { CAMP_TABS, type CampTab, campTab, countOf } from './campView.ts'
import { Chronicle } from './Chronicle.tsx'
import { FlexDialog } from './FlexDialog.tsx'
import { Ranks } from './Ranks.tsx'
import { TrophyShelf } from './TrophyShelf.tsx'
import './camp.css'
import { isOnline } from '../../lib/mode.ts'

const TABS: Record<CampTab, { label: string; icon: PixelIconName }> = {
  ranks: { label: 'Ranks', icon: 'ranks' },
  stats: { label: 'Stats', icon: 'stats' },
  trophies: { label: 'Trophies', icon: 'trophy' },
}

/** Where each tab's plank is cut from the texture, as in the mockup. */
const TAB_WOOD: Record<CampTab, string> = {
  ranks: 'calc(-40 * var(--wood-u)) calc(-30 * var(--wood-u))',
  stats: 'calc(-220 * var(--wood-u)) calc(-160 * var(--wood-u))',
  trophies: 'calc(-380 * var(--wood-u)) calc(-80 * var(--wood-u))',
}

/** Who is resting at the camp: their name, flags, points and rank. */
function PlayerPlank({ profile }: { profile: Profile }) {
  return (
    <section className="wood-plank camp__player" aria-label={`${profile.username}, rank ${profile.rank}`}>
      <span className="wood-nail" style={{ left: 8, top: 12 }} />
      <span className="wood-nail" style={{ left: 8, bottom: 16 }} />
      <span className="wood-nail" style={{ right: 8, top: 12 }} />
      <span className="wood-nail" style={{ right: 8, bottom: 16 }} />
      <span className="wood-seal camp__initial" aria-hidden="true">
        {profile.username.charAt(0).toUpperCase()}
      </span>
      <span className="camp__who">
        <span className="camp__name">{profile.username}</span>
        <span className="camp__holding" aria-hidden="true">
          holding {countOf(profile.flags.length, 'flag')} · {profile.score.toLocaleString('en-US')} pts
        </span>
      </span>
      {/* The same numbers for screen readers and tests, each with its name. */}
      <dl className="wood-sr camp__numbers">
        <div>
          <dt>Score</dt>
          <dd>{profile.score}</dd>
        </div>
        <div>
          <dt>Rank</dt>
          <dd>#{profile.rank}</dd>
        </div>
        <div>
          <dt>Flags</dt>
          <dd>{profile.flags.length}</dd>
        </div>
      </dl>
      <span className="wood-sign camp__rank" aria-hidden="true">
        <span className="wood-lbl">rank</span>
        <span className="wood-hd">#{profile.rank}</span>
      </span>
    </section>
  )
}

/** The three planks that switch between the Camp's sections. Arrow keys move between them. */
function Tabs({ tab }: { tab: CampTab }) {
  const list = useRef<HTMLDivElement>(null)
  function pick(next: CampTab) {
    navigate(`/camp?tab=${next}`, { replace: true })
  }
  function onKey(event: KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = CAMP_TABS[(CAMP_TABS.indexOf(tab) + step + CAMP_TABS.length) % CAMP_TABS.length]!
    pick(next)
    list.current?.querySelector<HTMLButtonElement>(`#camp-tab-${next}`)?.focus()
  }
  return (
    <div className="camp__tabs" role="tablist" aria-label="Camp sections" ref={list} onKeyDown={onKey}>
      {CAMP_TABS.map((name) => (
        <button
          key={name}
          id={`camp-tab-${name}`}
          type="button"
          role="tab"
          aria-selected={name === tab}
          aria-controls="camp-panel"
          tabIndex={name === tab ? 0 : -1}
          className={`wood-btn ${name === tab ? 'wood-sign' : 'wood-plank'} camp__tab`}
          style={{ backgroundPosition: TAB_WOOD[name] }}
          onClick={() => pick(name)}
        >
          <PixelIcon name={TABS[name].icon} size={18} />
          {TABS[name].label}
        </button>
      ))}
    </div>
  )
}

/**
 * The Camp, after its wood mockup: the player's rank, their chronicle and trophies, and the whole
 * leaderboard. `/leaderboard` opens it on the ranks and `/profile` on the stats. A visitor without
 * a profile sees the ranks only.
 */
export function CampScreen() {
  const actions = useGameActions()
  const profile = useGame((state) => state.profile)
  const path = usePath()
  const tab = campTab(path, profile !== null)
  const { data: venue, error, load } = usePolled(actions.venue)
  const [flexing, setFlexing] = useState(false)

  return (
    <div className="camp">
      <picture className="camp__backdrop">
        <source media={REDUCED_MOTION} srcSet={BACKDROP_STILL_URL} />
        <img src={BACKDROP_URL} alt="" />
      </picture>

      <header className="camp__top">
        <MenuLink href="/hub" className="wood-btn wood-plank camp__back" aria-label="Back to the hub">
          <PixelIcon name="back" size={18} />
        </MenuLink>
        <div className="wood-paper wood-dog camp__tag">
          <span className="wood-nail" style={{ left: 11, top: 24 }} />
          <h1 className="wood-hd">Camp</h1>
          <p className="wood-lbl wood-ink2">rest, count your spoils</p>
        </div>
      </header>

      <div className="camp__view" aria-hidden="true" />

      {profile ? (
        <>
          <PlayerPlank profile={profile} />
          <Tabs tab={tab} />
        </>
      ) : (
        <p className="wood-paper camp__visitor">
          {isOnline()
            ? 'Pick a name to join the hunt and earn a place here.'
            : 'Scan the registration code at the JetBrains booth to join the hunt and earn a place here.'}
        </p>
      )}

      <div id="camp-panel" role={profile ? 'tabpanel' : undefined} aria-labelledby={profile ? `camp-tab-${tab}` : undefined} className="camp__panel" key={tab}>
        {tab === 'ranks' && <Ranks venue={venue} error={error} onRetry={load} me={profile?.id} />}
        {tab === 'stats' && profile && <Chronicle profile={profile} />}
        {tab === 'trophies' && profile && <TrophyShelf pois={venue?.pois ?? null} stats={profile.stats} />}
      </div>

      <nav className="camp__bottom" aria-label="Onward">
        {isOnline() ? (
          <MenuLink href="/hub" className="wood-btn wood-sign camp__next">
            <PixelIcon name="hub" size={24} />
            Next boss
          </MenuLink>
        ) : (
          <MenuLink href="/scanner" className="wood-btn wood-sign camp__next" onPointerDown={() => warm(loadScannerChunk)}>
            <PixelIcon name="qr" size={24} />
            Next rune
          </MenuLink>
        )}
        {profile && (
          <button type="button" className="wood-btn wood-plank camp__flex" onClick={() => setFlexing(true)}>
            <PixelIcon name="camera" size={24} />
            Flex
          </button>
        )}
      </nav>

      {flexing && profile && <FlexDialog profile={profile} venue={venue} onClose={() => setFlexing(false)} />}
    </div>
  )
}
