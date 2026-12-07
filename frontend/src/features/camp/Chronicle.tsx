import { useState } from 'react'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { useCountdown } from '../../hooks/useCountdown.ts'
import { bossName } from '../../lib/bosses.ts'
import { formatClock } from '../../lib/format.ts'
import { useGame, useServerNow } from '../../store/index.ts'
import type { Cooldown, Profile } from '../../types/index.ts'
import { EmailForm } from '../profile/EmailForm.tsx'
import { statTiles } from './campView.ts'
import { isOnline } from '../../lib/mode.ts'
import { googleEnabled } from '../../lib/google/google.ts'
import { SaveWithGoogle } from '../profile/SaveWithGoogle.tsx'

function CooldownRow({ cooldown }: { cooldown: Cooldown }) {
  const left = useCountdown(cooldown.endsAt, 500)
  if (!left) return null
  return (
    <li>
      <span>{cooldown.poiName}</span>
      <span className="camp-list__value">{formatClock(left)}</span>
    </li>
  )
}

/** "Your chronicle": what the player has done, then their flags, their cooldowns and their email. */
export function Chronicle({ profile }: { profile: Profile }) {
  const cooldowns = useGame((state) => state.cooldowns)
  const now = useServerNow(1000)
  const [editingEmail, setEditingEmail] = useState(false)
  const waiting = cooldowns.filter((cooldown) => cooldown.endsAt > now)

  return (
    <div className="camp-chronicle wood-pop">
      <section className="wood-paper wood-dog camp-card" aria-labelledby="camp-chronicle">
        <span className="wood-nail" style={{ left: 10, top: 10 }} />
        <span className="wood-nail" style={{ right: 10, top: 10 }} />
        <h2 className="wood-hd camp-card__title" id="camp-chronicle">
          Your chronicle
        </h2>
        <dl className="camp-tiles">
          {statTiles(profile.stats).map((tile) => (
            <div className="camp-tile" key={tile.label}>
              <dt className="wood-ink2">{tile.label}</dt>
              <dd className={`wood-hd camp-tile__value${tile.tone ? ` wood-${tile.tone}` : ''}`}>{tile.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wood-paper camp-card" aria-labelledby="camp-flags">
        <h3 className="camp-card__sub" id="camp-flags">
          <PixelIcon name="flag" size={14} /> Your flags
        </h3>
        {profile.flags.length === 0 ? (
          <p className="wood-ink2">
            {isOnline()
              ? 'You hold no flags yet. Tap a spot on the Hub and beat its boss to capture one.'
              : 'You hold no flags yet. Scan the QR code at a spot and beat its boss to capture one.'}
          </p>
        ) : (
          <ul className="camp-list">
            {profile.flags.map((flag) => (
              <li key={flag.id}>
                <span>
                  {flag.name}
                  {flag.boss ? ` · ${bossName(flag.boss.id)}` : ''}
                </span>
                {flag.holder && <span className="camp-list__value">+{flag.holder.passivePointsPerMinute}/min</span>}
              </li>
            ))}
          </ul>
        )}
        {waiting.length > 0 && (
          <>
            <h3 className="camp-card__sub">
              <PixelIcon name="lock" size={12} /> Cooldowns
            </h3>
            <ul className="camp-list">
              {waiting.map((cooldown) => (
                <CooldownRow key={cooldown.poiId} cooldown={cooldown} />
              ))}
            </ul>
          </>
        )}
      </section>

      {/* The online demo asks for no email: a player saves their account with Google instead. */}
      {isOnline() && googleEnabled() && (
        <section className="wood-paper camp-card camp-email" aria-labelledby="camp-account">
          <h3 className="camp-card__sub" id="camp-account">
            Your account
          </h3>
          {profile.saved ? (
            <p className="wood-ink2">Saved with Google. Sign in with it to play on from another device.</p>
          ) : (
            <>
              <p className="wood-ink2">Save your progress with Google to keep it and to play on from another device.</p>
              <SaveWithGoogle />
            </>
          )}
        </section>
      )}
      {!isOnline() && (
        <section className="wood-paper camp-card camp-email" aria-labelledby="camp-email">
          <h3 className="camp-card__sub" id="camp-email">
            Your email
          </h3>
          {profile.emailStatus !== 'none' ? (
            <p className="wood-ink2">Saved. We will contact you there if you win a prize.</p>
          ) : editingEmail || profile.needsEmail ? (
            <EmailForm onSaved={() => setEditingEmail(false)} />
          ) : (
            <>
              <p className="wood-ink2">Add your email to be reachable if you win a prize.</p>
              <button className="camp-link" type="button" onClick={() => setEditingEmail(true)}>
                Add my email
              </button>
            </>
          )}
        </section>
      )}
    </div>
  )
}
