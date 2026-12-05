import { useState } from 'react'
import { Icon, Panel } from '../../components/ui/index.ts'
import { useCountdown } from '../../hooks/useCountdown.ts'
import '../../lib/app-ui.css'
import { bossName } from '../../lib/bosses.ts'
import { formatClock } from '../../lib/format.ts'
import { ScanButton } from '../../lib/ScanButton.tsx'
import { useGame, useServerNow } from '../../store/index.ts'
import type { Cooldown } from '../../types/index.ts'
import { EmailForm } from './EmailForm.tsx'
import './profile.css'

function CooldownRow({ cooldown }: { cooldown: Cooldown }) {
  const left = useCountdown(cooldown.endsAt, 500)
  if (!left) return null
  return (
    <li>
      <span>{cooldown.poiName}</span>
      <span>{formatClock(left)}</span>
    </li>
  )
}

/** The player's own page: score, rank, flags they hold, cooldowns and the state of their email. */
export function ProfileScreen() {
  const profile = useGame((state) => state.profile)
  const cooldowns = useGame((state) => state.cooldowns)
  const now = useServerNow(1000)
  const [editingEmail, setEditingEmail] = useState(false)

  if (!profile) return null
  const waiting = cooldowns.filter((cooldown) => cooldown.endsAt > now)

  return (
    <>
      <h1 className="app__title">{profile.username}</h1>

      <Panel>
        <dl className="profile__stats">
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
      </Panel>

      <ScanButton />

      <Panel
        heading={
          <>
            <Icon name="flag" /> Your flags
          </>
        }
      >
        {profile.flags.length === 0 ? (
          <p className="app__lead">You hold no flags yet. Scan the QR code at a spot and beat its boss to capture one.</p>
        ) : (
          <ul className="app-list">
            {profile.flags.map((flag) => (
              <li key={flag.id}>
                <span>
                  {flag.name}
                  {flag.boss ? ` · ${bossName(flag.boss.id)}` : ''}
                </span>
                {flag.holder && <span className="app-tag">+{flag.holder.passivePointsPerMinute}/min</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {waiting.length > 0 && (
        <Panel
          heading={
            <>
              <Icon name="clock" /> Cooldowns
            </>
          }
        >
          <ul className="app-list">
            {waiting.map((cooldown) => (
              <CooldownRow key={cooldown.poiId} cooldown={cooldown} />
            ))}
          </ul>
        </Panel>
      )}

      <Panel heading="Your email">
        {profile.emailStatus !== 'none' ? (
          <p className="app__lead">Saved. We will contact you there if you win a prize.</p>
        ) : editingEmail || profile.needsEmail ? (
          <EmailForm onSaved={() => setEditingEmail(false)} />
        ) : (
          <div className="app__stack">
            <p className="app__lead">Add your email to be reachable if you win a prize.</p>
            <button className="profile__link" type="button" onClick={() => setEditingEmail(true)}>
              Add my email
            </button>
          </div>
        )}
      </Panel>

      <p className="app-note">Scan the QR code at a spot to fight its boss.</p>
    </>
  )
}
