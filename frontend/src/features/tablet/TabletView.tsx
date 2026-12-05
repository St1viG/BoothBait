import type { ReactNode } from 'react'
import { HealthBar, Icon, type IconName } from '../../components/ui/index.ts'
import type { Fighter, TabletSnapshot, UnixMs } from '../../types'
import { QrCode } from './QrCode.tsx'
import { formatCountdown, formatFightTime, showsQr, tabletScreen } from './tabletState.ts'
import './tablet.css'

export interface TabletViewProps {
  snapshot: TabletSnapshot
  /** The current server time. */
  serverNow: UnixMs
}

/** Everything a POI tablet shows, picked from the snapshot. */
export function TabletView({ snapshot, serverNow }: TabletViewProps) {
  const { poi, qr } = snapshot
  const screen = tabletScreen(snapshot, serverNow)
  const scannable = showsQr(screen) && qr !== null

  return (
    <div className="bb-root bb-tablet" data-screen={screen.kind}>
      <header className="bb-tablet__header">
        <h1 className="bb-tablet__boss">{poi.boss ? poi.boss.name : poi.name}</h1>
        {poi.boss && <p className="bb-tablet__poi">{poi.name}</p>}
        <FlagLine snapshot={snapshot} />
      </header>

      <main className="bb-tablet__main">
        {scannable && (
          <div className="bb-tablet__qr-box">
            <QrCode className="bb-tablet__qr" value={qr.url} label={`Scan to fight ${poi.boss?.name ?? ''}`} />
            <p className="bb-tablet__hint">
              <Icon name="qr" /> Scan with your phone camera
            </p>
          </div>
        )}
        <div className="bb-tablet__status">
          <Status snapshot={snapshot} serverNow={serverNow} />
        </div>
      </main>
    </div>
  )
}

function FlagLine({ snapshot }: { snapshot: TabletSnapshot }) {
  const { poi } = snapshot
  if (!poi.capturable || !poi.boss) return null
  if (!poi.holder) {
    return (
      <p className="bb-tablet__flag">
        <Icon name="flag" /> Flag is free. Kill the boss to take it: {poi.capturePoints} points
      </p>
    )
  }
  return (
    <p className="bb-tablet__flag">
      <Icon name="flag" /> Held by <strong>{poi.holder.username}</strong>. Beat{' '}
      <strong>{formatFightTime(poi.holder.timeMs)}</strong> to take it
    </p>
  )
}

function Status({ snapshot, serverNow }: TabletViewProps) {
  const screen = tabletScreen(snapshot, serverNow)
  switch (screen.kind) {
    case 'not_started':
      return <Message icon="hourglass" title="The game has not started yet" text="Come back soon!" />
    case 'paused':
      return (
        <Message
          icon="pause"
          title={screen.resumesAt ? 'Time of peace' : 'Game paused'}
          text={
            screen.resumesAt
              ? `Fights are back in ${formatCountdown(screen.resumesAt - serverNow)}`
              : 'Fights are back soon.'
          }
        />
      )
    case 'ended':
      return <Message icon="trophy" title="The game is over" text="Thanks for playing! Check the leaderboard." />
    case 'no_boss':
      return <Message icon="cross" title="No boss here" text="This spot has no fight right now." />
    case 'closing_soon':
      return <Message icon="clock" title="No new fights" text="A break is coming up. New fights start after it." />
    case 'idle':
      return (
        <Message
          icon="sword"
          title="Waiting for a challenger"
          text="Scan to fight. Up to 5 players can join one round."
        />
      )
    case 'forming':
      return (
        <div className="bb-tablet__forming">
          <p className="bb-tablet__label">{screen.full ? 'Round full, starting in' : 'Round starts in'}</p>
          <p className="bb-tablet__countdown" aria-live="polite">
            {formatCountdown(screen.msLeft)}
          </p>
          <p className="bb-tablet__count">
            <Icon name="players" /> {screen.round.fighters.length} / {screen.round.maxFighters} players
          </p>
          <FighterNames fighters={screen.round.fighters} />
          {!screen.full && <p className="bb-tablet__hint">Scan now to join!</p>}
        </div>
      )
    case 'running':
      return (
        <div className="bb-tablet__running">
          <p className="bb-tablet__label">
            <Icon name="sword" /> Fight in progress
          </p>
          <ul className="bb-tablet__fighters">
            {screen.round.fighters.map((f) => (
              <RunningFighter key={f.playerId} fighter={f} />
            ))}
          </ul>
          <p className="bb-tablet__hint">Wait for the next round</p>
        </div>
      )
  }
}

function Message({ icon, title, text }: { icon: IconName; title: string; text: ReactNode }) {
  return (
    <div className="bb-tablet__message">
      <Icon name={icon} size={64} />
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  )
}

function FighterNames({ fighters }: { fighters: Fighter[] }) {
  if (fighters.length === 0) return null
  return (
    <ul className="bb-tablet__names">
      {fighters.map((f) => (
        <li key={f.playerId}>{f.username}</li>
      ))}
    </ul>
  )
}

const OUT_ICONS: Partial<Record<Fighter['status'], IconName>> = {
  died: 'skull',
  left: 'leave',
  won: 'trophy',
}

function RunningFighter({ fighter }: { fighter: Fighter }) {
  const outIcon = OUT_ICONS[fighter.status]
  return (
    <li className="bb-tablet__fighter" data-status={fighter.status}>
      <p className="bb-tablet__fighter-name">
        {outIcon && <Icon name={outIcon} label={fighter.status} />}
        {fighter.username}
        {fighter.stacks > 0 && (
          <span className="bb-tablet__stacks">
            <Icon name="flame" label="stacks" size={18} />
            {fighter.stacks}
          </span>
        )}
      </p>
      <HealthBar label="Player" value={fighter.health} max={fighter.maxHealth} />
      <HealthBar label="Boss" value={fighter.bossHealth} max={fighter.bossMaxHealth} side="boss" />
    </li>
  )
}
