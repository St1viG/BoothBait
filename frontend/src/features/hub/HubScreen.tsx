import { type ReactNode, useState } from 'react'
import { usePolled } from '../../hooks/usePolled.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import { bossTitle } from '../../lib/bosses.ts'
import { formatClock } from '../../lib/format.ts'
import { loadScannerChunk, warm } from '../../lib/screenChunks.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import type { DisplaySnapshot, POI, Profile } from '../../types/index.ts'
import { Sprite } from '../battle/Sprite.tsx'
import { bossSheetUrl } from '../battle/sprites.ts'
import { useArrival } from '../menu/index.ts'
import { MenuLink } from '../menu/MenuLink.tsx'
import { HubMap } from './HubMap.tsx'
import { PixelIcon } from './PixelIcon.tsx'
import { countOf, defaultSpot, dungeonName, dungeonPlace, holderLine, myEntry, playerColour, shortRanking } from './hubView.ts'
import './hub.css'

/** Who is playing, with their score and rank, and how many flags are theirs. */
function PlayerCard({ profile, venue }: { profile: Profile | null; venue: DisplaySnapshot | null }) {
  if (!profile) {
    return (
      <header className="hub__top">
        <MenuLink href="/how-to-play" className="hub__box hub__player">
          <span className="hub__avatar" aria-hidden="true">
            ?
          </span>
          <span className="hub__who">
            <strong>New here?</strong>
            <span className="hub__small">Scan the booth code to play</span>
          </span>
        </MenuLink>
      </header>
    )
  }
  const mine = myEntry(venue?.leaderboard ?? [], profile)!
  const total = venue?.pois.filter((poi) => poi.capturable).length
  const held = venue ? venue.pois.filter((poi) => poi.holder?.playerId === profile.id).length : profile.flags.length
  return (
    <header className="hub__top">
      <MenuLink href="/profile" className="hub__box hub__player" aria-label={`My profile: ${profile.username}, ${mine.score} points, rank ${mine.rank}`}>
        <span className="hub__avatar" aria-hidden="true">
          {profile.username.charAt(0).toUpperCase()}
        </span>
        <span className="hub__who">
          <strong>{profile.username}</strong>
          <span className="hub__small">
            {mine.score} pts · rank #{mine.rank}
          </span>
        </span>
      </MenuLink>
      <p className="hub__box hub__flags" aria-label={total === undefined ? `Flags you hold: ${held}` : `Flags you hold: ${held} of ${total}`}>
        <PixelIcon name="flag" size={20} />
        <span>
          {held}
          {total !== undefined && <span className="hub__of">/{total}</span>}
        </span>
      </p>
    </header>
  )
}

/** What the player can do about the chosen spot. A fight always starts with a scan of its code. */
function SpotAction({ poi, playerId }: { poi: POI; playerId: string | undefined }) {
  const cooldown = useGame((state) => state.cooldowns.find((candidate) => candidate.poiId === poi.id))
  const left = useCountdown(cooldown?.endsAt ?? null, 500)
  if (poi.holder && poi.holder.playerId === playerId) {
    return (
      <p className="hub__mine">
        <PixelIcon name="check" size={18} />
        You hold it
      </p>
    )
  }
  if (!poi.boss) return null
  if (left) {
    return (
      <p className="hub__wait">
        Again in <strong>{formatClock(left)}</strong>
      </p>
    )
  }
  return (
    <MenuLink href="/scanner" className="hub__button hub__scan" onPointerDown={() => warm(loadScannerChunk)}>
      <PixelIcon name="qr" size={20} />
      {!poi.capturable ? 'Scan to fight' : poi.holder ? 'Scan to steal' : 'Scan to claim'}
    </MenuLink>
  )
}

function SpotCard({ poi, playerId }: { poi: POI; playerId: string | undefined }) {
  const ring = poi.holder ? playerColour(poi.holder.playerId, playerId) : undefined
  return (
    <section className="hub__box hub__card" aria-label="Chosen dungeon" style={ring ? { boxShadow: `0 0 0 2px #05060c, 0 0 0 4px ${ring}` } : undefined}>
      <div className="hub__art">
        {poi.boss ? <Sprite sheetUrl={bossSheetUrl(poi.boss.id)} animation="idle" size={56} label={bossTitle(poi.boss.id)} /> : <PixelIcon name="lock" size={22} />}
      </div>
      <div className="hub__about">
        <h2>{dungeonName(poi)}</h2>
        <p className="hub__small">{dungeonPlace(poi)}</p>
        <p className="hub__small hub__holder" style={ring ? { color: ring } : undefined}>
          {holderLine(poi, playerId)}
        </p>
      </div>
      <SpotAction poi={poi} playerId={playerId} />
    </section>
  )
}

function Ranking({ venue, profile }: { venue: DisplaySnapshot | null; profile: Profile | null }) {
  const { top, below } = shortRanking(venue?.leaderboard ?? [], profile)
  const row = (entry: DisplaySnapshot['leaderboard'][number]) => (
    <li key={entry.playerId} className="hub__row" data-me={entry.playerId === profile?.id} data-place={entry.rank <= 3 ? entry.rank : undefined}>
      <span className="hub__rank">{entry.rank}</span>
      <span className="hub__swatch" style={{ background: entry.playerId === profile?.id ? undefined : playerColour(entry.playerId, undefined) }} aria-hidden="true" />
      <span className="hub__name">{entry.username}</span>
      <span className="hub__small">{countOf(entry.flagsHeld, 'flag')}</span>
      <span className="hub__score">{entry.score.toLocaleString('en-US')}</span>
    </li>
  )
  return (
    <section className="hub__box hub__ranking" aria-labelledby="hub-ranking">
      <div className="hub__ranking-head">
        <h2 id="hub-ranking">Leaderboard</h2>
        <MenuLink href="/leaderboard" className="hub__more">
          All ranks
          <PixelIcon name="next" size={8} />
        </MenuLink>
      </div>
      {top.length === 0 && !below ? (
        <p className="hub__small hub__empty">{venue ? 'No players yet. Be the first!' : 'Loading the ranking…'}</p>
      ) : (
        <ol>
          {top.map(row)}
          {below && (
            <>
              <li className="hub__gap" aria-hidden="true">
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

function Shortcut({ href, icon, children, main }: { href: string; icon: 'dungeons' | 'qr' | 'camp'; children: ReactNode; main?: boolean }) {
  return (
    <MenuLink
      href={href}
      className={main ? 'hub__button hub__shortcut hub__shortcut--main' : 'hub__button hub__shortcut'}
      onPointerDown={href === '/scanner' ? () => warm(loadScannerChunk) : undefined}
    >
      <PixelIcon name={icon} size={26} />
      {children}
    </MenuLink>
  )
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
  const chosen = venue && (venue.pois.find((poi) => poi.id === chosenId) ?? defaultSpot(venue.pois, lastSpot?.poiId))

  return (
    <div className="hub">
      {arrived && <div className="menu-arrival" aria-hidden="true" />}
      <h1 className="hub__title">Hub</h1>
      <PlayerCard profile={profile} venue={venue} />
      <HubMap venue={venue} error={error} me={profile} hereId={lastSpot?.poiId} chosenId={chosen?.id} onChoose={setChosenId} />
      {chosen ? (
        <SpotCard poi={chosen} playerId={profile?.id} />
      ) : (
        <section className="hub__box hub__card">
          {error && !venue ? (
            <>
              <p className="hub__about hub__error" role="alert">
                {error}
              </p>
              <button type="button" className="hub__button hub__scan" onClick={load}>
                Try again
              </button>
            </>
          ) : (
            <p className="hub__about hub__small" role="status">
              {venue ? 'No dungeons yet.' : 'Loading the dungeons…'}
            </p>
          )}
        </section>
      )}
      <Ranking venue={venue} profile={profile} />
      <nav className="hub__nav" aria-label="Shortcuts">
        <Shortcut href="/map" icon="dungeons">
          Dungeons
        </Shortcut>
        <Shortcut href="/scanner" icon="qr" main>
          Scan rune
        </Shortcut>
        <Shortcut href="/leaderboard" icon="camp">
          Camp
        </Shortcut>
      </nav>
    </div>
  )
}

