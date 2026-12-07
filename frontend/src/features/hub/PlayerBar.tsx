import { CountUp } from '../../components/ui/CountUp.tsx'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import type { DisplaySnapshot, Profile } from '../../types/index.ts'
import { MenuLink } from '../menu/MenuLink.tsx'
import { myEntry } from './hubView.ts'
import './playerBar.css'
import { isOnline } from '../../lib/mode.ts'

const formatScore = (score: number) => score.toLocaleString('en-US')

/**
 * The top of the Hub and the Dungeons: the player's parchment card, with their score and rank,
 * and the plank with how many flags are theirs. A visitor is shown the way in.
 */
export function PlayerBar({ profile, venue }: { profile: Profile | null; venue: DisplaySnapshot | null }) {
  if (!profile) {
    return (
      <header className="player-bar">
        <MenuLink href={isOnline() ? '/register' : '/how-to-play'} className="wood-paper wood-dog player-bar__card">
          <span className="wood-nail" style={{ left: 11, top: 'calc(50% - 5px)' }} />
          <span className="wood-seal player-bar__seal" aria-hidden="true">
            ?
          </span>
          <span className="player-bar__who">
            <strong>New here?</strong>
            <span className="wood-ink2">{isOnline() ? 'Pick a name to play' : 'Scan the booth code to play'}</span>
          </span>
        </MenuLink>
      </header>
    )
  }
  const mine = myEntry(venue?.leaderboard ?? [], profile)!
  const total = venue?.pois.filter((poi) => poi.capturable).length
  const held = venue ? venue.pois.filter((poi) => poi.holder?.playerId === profile.id).length : profile.flags.length
  return (
    <header className="player-bar">
      <MenuLink
        href="/profile"
        className="wood-paper wood-dog player-bar__card"
        aria-label={`My profile: ${profile.username}, ${mine.score} points, rank ${mine.rank}`}
      >
        <span className="wood-nail" style={{ left: 11, top: 'calc(50% - 5px)' }} />
        <span className="wood-seal player-bar__seal" aria-hidden="true">
          {profile.username.charAt(0).toUpperCase()}
        </span>
        <span className="player-bar__who">
          <strong>{profile.username}</strong>
          <span className="wood-ink2">
            <span className="wood-num">
              <CountUp value={mine.score} format={formatScore} />
            </span>{' '}
            pts · rank <span className="wood-num">#{mine.rank}</span>
          </span>
        </span>
      </MenuLink>
      <p className="wood-plank player-bar__flags" aria-label={total === undefined ? `Flags you hold: ${held}` : `Flags you hold: ${held} of ${total}`}>
        <span className="wood-nail" style={{ left: 8, top: 'calc(50% - 5px)' }} />
        <PixelIcon name="flag" size={20} color="var(--wood-gold)" className="player-bar__flag" />
        <span className="wood-num">
          {held}
          {total !== undefined && <span className="player-bar__of">/{total}</span>}
        </span>
      </p>
    </header>
  )
}
