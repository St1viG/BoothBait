import { type ReactNode, useEffect, useRef, useState } from 'react'
import { PixelIcon, type PixelIconName } from '../../components/ui/PixelIcon.tsx'
import { usePolled } from '../../hooks/usePolled.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import { formatClock } from '../../lib/format.ts'
import { isOnline } from '../../lib/mode.ts'
import { loadScannerChunk, warm } from '../../lib/screenChunks.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import type { DisplaySnapshot, LeaderboardEntry, POI, Profile } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { bossSheetUrl } from '../battle/sprites.ts'
import { useArrival } from '../menu/index.ts'
import { MenuLink } from '../menu/MenuLink.tsx'
import { FightButton } from './FightButton.tsx'
import { HubMap } from './HubMap.tsx'
import { countOf, defaultSpot, dungeonName, holderLine, isSealed, lostFlags, playerColour, shortRanking, shownName, shownPlace } from './hubView.ts'
import { PlayerBar } from './PlayerBar.tsx'
import './hub.css'

/**
 * What the player can do about a spot. At the venue a fight starts with a scan of its code; in the
 * online demo, with a tap on this button. Shared with the Dungeons.
 */
export function SpotAction({ poi, playerId, sign = false }: { poi: POI; playerId: string | undefined; sign?: boolean }) {
  const cooldown = useGame((state) => state.cooldowns.find((candidate) => candidate.poiId === poi.id))
  const left = useCountdown(cooldown?.endsAt ?? null, 500)
  if (poi.holder && poi.holder.playerId === playerId) {
    return <p className="wood-stamp wood-green spot-action__mine">{sign ? 'Yours' : 'You hold it'}</p>
  }
  if (!poi.boss) return null
  if (left) {
    return (
      <p className="spot-action__wait">
        Again in <strong>{formatClock(left)}</strong>
      </p>
    )
  }
  const verb = !poi.capturable ? 'fight' : poi.holder ? 'steal' : 'claim'
  if (isOnline()) return <FightButton poi={poi} verb={verb} sign={sign} />
  if (sign) {
    return (
      <MenuLink href="/scanner" className="wood-btn wood-sign spot-action__sign" onPointerDown={() => warm(loadScannerChunk)} aria-label={`Scan to ${verb}`}>
        {verb.charAt(0).toUpperCase() + verb.slice(1)}
        <PixelIcon name="next" size={10} />
      </MenuLink>
    )
  }
  return (
    <MenuLink href="/scanner" className="wood-btn wood-plank spot-action__scan" onPointerDown={() => warm(loadScannerChunk)}>
      <PixelIcon name="qr" size={20} color="#8fe3d6" />
      Scan to {verb}
    </MenuLink>
  )
}

/** A boss's portrait in its frame: in shadow until faced, a lock where a spot has no boss. */
export function BossPortrait({ poi, sealed, size }: { poi: POI; sealed: boolean; size: number }) {
  return (
    <span className="wood-port boss-portrait" data-sealed={sealed} style={{ width: size, height: size }}>
      {poi.boss ? (
        <Sprite sheetUrl={bossSheetUrl(poi.boss.id)} animation="idle" size={size} label={sealed ? 'Unknown boss, face it to reveal' : dungeonName(poi)} />
      ) : (
        <PixelIcon name="lock" size={22} color="#8a7f70" />
      )}
    </span>
  )
}

function SpotCard({ poi, profile }: { poi: POI; profile: Profile | null }) {
  const sealed = isSealed(poi, profile)
  const mine = poi.holder?.playerId === profile?.id && poi.holder !== null
  return (
    <section className="wood-paper wood-dog hub__card" aria-label="Chosen dungeon">
      <span className="wood-tack" style={{ left: 'calc(50% - 7px)', top: 5 }} />
      <BossPortrait poi={poi} sealed={sealed} size={56} />
      <div className="hub__about">
        <h2 className="wood-hd">{shownName(poi, profile)}</h2>
        <p className="wood-ink2 hub__product">{shownPlace(poi, profile)}</p>
        <p className="hub__holder" data-tone={mine ? 'mine' : poi.holder ? 'taken' : 'free'}>
          {holderLine(poi, profile?.id)}
          {poi.holder && !mine && poi.capturable && ' · bounty open'}
        </p>
      </div>
      <SpotAction poi={poi} playerId={profile?.id} />
    </section>
  )
}

function Ranking({ venue, profile }: { venue: DisplaySnapshot | null; profile: Profile | null }) {
  const { top, below } = shortRanking(venue?.leaderboard ?? [], profile)
  const row = (entry: LeaderboardEntry) => (
    <li key={entry.playerId} className="hub__row" data-me={entry.playerId === profile?.id} data-place={entry.rank <= 3 ? entry.rank : undefined}>
      <span className="wood-hd hub__rank">{entry.rank}</span>
      <span className="hub__swatch" style={{ background: playerColour(entry.playerId, profile?.id) }} aria-hidden="true" />
      <span className="hub__name">{entry.username}</span>
      <span className="wood-ink2 hub__flagcount">{countOf(entry.flagsHeld, 'flag')}</span>
      <span className="hub__score">{entry.score.toLocaleString('en-US')}</span>
    </li>
  )
  return (
    <section className="wood-paper wood-scroll hub__ranking" aria-labelledby="hub-ranking">
      <div className="hub__ranking-head">
        <h2 id="hub-ranking" className="wood-hd">
          Leaderboard
        </h2>
        <MenuLink href="/leaderboard" className="hub__more">
          All ranks
          <PixelIcon name="next" size={8} />
        </MenuLink>
      </div>
      {top.length === 0 && !below ? (
        <p className="wood-ink2 hub__empty">{venue ? 'No players yet. Be the first!' : 'Loading the ranking…'}</p>
      ) : (
        <ol>
          {top.map(row)}
          {below && (
            <>
              <li className="wood-ink2 hub__gap" aria-hidden="true">
                · · ·
              </li>
              {row(below)}
            </>
          )}
        </ol>
      )}
    </section>
  )
}

function Shortcut({ href, icon, children, main }: { href: string; icon: PixelIconName; children: ReactNode; main?: boolean }) {
  return (
    <MenuLink
      href={href}
      className={main ? 'wood-btn wood-sign hub__shortcut hub__shortcut--main' : 'wood-btn wood-plank hub__shortcut'}
      onPointerDown={href === '/scanner' ? () => warm(loadScannerChunk) : undefined}
    >
      <PixelIcon name={icon} size={26} />
      {children}
    </MenuLink>
  )
}

/** The spots whose flag the player lost while looking at the Hub, so the news can say so. */
function useStolenFlags(pois: POI[] | undefined, me: string | undefined): ReadonlySet<string> {
  const before = useRef<POI[] | null>(null)
  const [stolen, setStolen] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    if (!pois) return
    const lost = before.current ? lostFlags(before.current, pois, me) : []
    before.current = pois
    if (lost.length > 0) setStolen((previous) => new Set([...previous, ...lost]))
  }, [pois, me])
  return stolen
}

/**
 * Where the doors lead: who holds which dungeon on a drawn map, the chosen one up close, the
 * leaders, and the ways on. It asks the server again while it is looked at.
 */
export function HubScreen() {
  const actions = useGameActions()
  const profile = useGame((state) => state.profile)
  const lastSpot = useGame((state) => state.lastSpot)
  const { data: venue, error, load } = usePolled(actions.venue)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const arrived = useArrival()
  const stolen = useStolenFlags(venue?.pois, profile?.id)
  const chosen = venue && (venue.pois.find((poi) => poi.id === chosenId) ?? defaultSpot(venue.pois, lastSpot?.poiId))

  return (
    <div className="wood-board hub">
      {arrived && <div className="menu-arrival" aria-hidden="true" />}
      <h1 className="wood-sr">Hub</h1>
      <PlayerBar profile={profile} venue={venue} />
      <HubMap venue={venue} error={error} me={profile} hereId={lastSpot?.poiId} chosenId={chosen?.id} onChoose={setChosenId} stolen={stolen} />
      {chosen ? (
        <SpotCard poi={chosen} profile={profile} />
      ) : (
        <section className="wood-paper wood-dog hub__card">
          {error && !venue ? (
            <>
              <p className="hub__about wood-red" role="alert">
                {error}
              </p>
              <button type="button" className="wood-btn wood-plank spot-action__scan" onClick={load}>
                Try again
              </button>
            </>
          ) : (
            <p className="hub__about wood-ink2" role="status">
              {venue ? 'No dungeons yet.' : 'Loading the dungeons…'}
            </p>
          )}
        </section>
      )}
      <Ranking venue={venue} profile={profile} />
      <nav className="hub__nav" data-scanner={!isOnline()} aria-label="Shortcuts">
        <Shortcut href="/dungeons" icon="dungeons">
          Dungeons
        </Shortcut>
        {!isOnline() && (
          <Shortcut href="/scanner" icon="qr" main>
            Scan rune
          </Shortcut>
        )}
        <Shortcut href="/camp" icon="camp">
          Camp
        </Shortcut>
      </nav>
    </div>
  )
}
