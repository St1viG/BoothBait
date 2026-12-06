import type { CSSProperties } from 'react'
import { bossIconUrl } from '../../lib/bosses.ts'
import type { DisplaySnapshot, UnixMs } from '../../types/index.ts'
import { gameStatusLine } from '../display/gameStatus.ts'
import { QrCode } from '../tablet/QrCode.tsx'
import { BoothIcon } from './BoothIcon.tsx'
import { BoothMap } from './BoothMap.tsx'
import { BoothLog } from './BoothLog.tsx'
import { BoothRanks } from './BoothRanks.tsx'
import { ResetCooldowns } from './ResetCooldowns.tsx'
import type { LogLine } from './boothLog.ts'
import { shownAddress } from './boothLink.ts'
import { bossesOnShow, EMBERS } from './boothView.ts'
import './booth.css'

export interface BoothViewProps {
  snapshot: DisplaySnapshot
  serverNow: UnixMs
  /** What the QR code opens. */
  joinUrl: string
  offline?: boolean
  /** Hides the cursor. */
  idle?: boolean
  /** The battle log, newest first. */
  log?: LogLine[]
  /** Clears every player's cooldowns, for tests and the demo. Without it there is no button. */
  onResetCooldowns?: () => Promise<void>
}

/** JetBrains' own logo, the mark and the name, on white as the company draws it. */
const JETBRAINS_LOGO = '/assets/brand/jetbrains.png'

/** The steps under the code, the same promise the register screen makes. */
const STEPS = [
  { title: 'Pick a name', text: 'and you are in' },
  { title: 'Hunt a boss', text: 'scan its rune stone' },
  { title: 'Win the fight', text: 'steal its flag' },
]

/** The code to scan, in a scanner's sights, with the way in under it. */
function JoinPanel({ joinUrl }: { joinUrl: string }) {
  return (
    <section className="booth-panel booth-join" aria-labelledby="booth-join">
      <h2 className="booth-panel__tab" id="booth-join">
        Player join
      </h2>
      <p className="booth-join__call">Scan to play</p>
      <div className="booth-join__sights">
        <span className="booth-join__corner" data-at="tl" />
        <span className="booth-join__corner" data-at="tr" />
        <span className="booth-join__corner" data-at="bl" />
        <span className="booth-join__corner" data-at="br" />
        <div className="booth-join__qr">
          <QrCode className="booth-join__code" value={joinUrl} label="QR code: scan to open the game and register" />
        </div>
        <span className="booth-join__laser" aria-hidden="true" />
      </div>
      <p className="booth-join__url">{shownAddress(joinUrl)}</p>
      <ol className="booth-join__steps">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <span className="booth-join__num" aria-hidden="true">
              {index + 1}
            </span>
            <span>
              <strong>{step.title}</strong>
              <span className="booth-join__text">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** The bosses' heads beside the name of the game, bobbing out of step. */
function BossHeads({ ids }: { ids: string[] }) {
  return (
    <span className="booth__heads" aria-hidden="true">
      {ids.map((id, index) => (
        <img key={id} className="booth__head" src={bossIconUrl(id)} alt="" style={{ animationDelay: `${index * -0.45}s` }} />
      ))}
    </span>
  )
}

/**
 * The booth's big screen, at /booth: the code that brings newcomers into the game, the map of the
 * dungeons with their bosses and flags, and the leaderboard, dressed as an arcade game.
 */
export function BoothView({ snapshot, serverNow, joinUrl, offline = false, idle = false, log = [], onResetCooldowns }: BoothViewProps) {
  const line = gameStatusLine(snapshot.game, serverNow)
  // The map already counts down to the flag reset, so while fights run normally the top says how many are on.
  const usual = snapshot.game.status === 'running' && line.tone === 'calm'
  const fights = snapshot.rounds.filter((round) => round.status === 'running').length
  const bosses = bossesOnShow(snapshot.pois)
  const half = Math.ceil(bosses.length / 2)

  return (
    <div className={idle ? 'wood-board booth booth--idle' : 'wood-board booth'}>
      <div className="booth__embers" aria-hidden="true">
        {EMBERS.map((ember, index) => (
          <span
            key={index}
            className="booth__ember"
            style={{ left: `${ember.x}%`, animationDelay: `${ember.delay}s`, animationDuration: `${ember.time}s` } as CSSProperties}
          />
        ))}
      </div>

      <header className="booth__top">
        <div className="booth__brand">
          <img className="booth__brand-logo" src={JETBRAINS_LOGO} alt="JetBrains" width={720} height={156} />
        </div>

        <div className="booth__title">
          <BossHeads ids={bosses.slice(0, half)} />
          <h1 className="booth__logo">
            Booth Crawler
          </h1>
          <BossHeads ids={bosses.slice(half)} />
        </div>

        <div className="booth__hud">
          <div className="booth__chips" role="status">
          {usual ? (
            <>
              <p className="booth-chip" data-tone={offline ? 'off' : 'live'}>
                <span className="booth-chip__dot" aria-hidden="true" />
                <strong>{snapshot.stats.players}</strong>
                <span>{offline ? 'offline' : 'online'}</span>
              </p>
              <p className="booth-chip" data-tone="fight">
                <BoothIcon name="sword" size={18} />
                <strong>{fights}</strong>
                <span>{(fights === 1 ? 'fight' : 'fights') + ' now'}</span>
              </p>
            </>
          ) : (
            <p className="booth-chip" data-tone="alert">
              {line.text}
            </p>
          )}
          </div>
          {onResetCooldowns && <ResetCooldowns onReset={onResetCooldowns} />}
        </div>
      </header>

      <JoinPanel joinUrl={joinUrl} />

      <section className="booth__map" aria-labelledby="booth-map">
        <div className="booth-panel booth__map-panel">
          <h2 className="booth-panel__tab" id="booth-map">
            World map
          </h2>
          <BoothMap venue={snapshot} serverNow={serverNow} offline={offline} />
        </div>
      </section>

      <div className="booth__side">
        <BoothRanks entries={snapshot.leaderboard} limit={6} />
        <BoothLog lines={log} serverNow={serverNow} />
      </div>
    </div>
  )
}
