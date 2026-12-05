import { useState } from 'react'
import { Button, Panel } from '../../components/ui/index.ts'
import type { Game } from '../../types'
import { formatDateTime } from './format.ts'
import { useAction, useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'

const STATUS_TEXT: Record<Game['status'], string> = {
  not_started: 'Not started',
  running: 'Running',
  paused: 'Paused',
  ended: 'Ended',
}

/** Start, pause, resume, reset map and wipe, with the game state they act on. */
export function GameControls({ api, onUnauthorized }: PanelProps) {
  const snapshot = useLoad(() => api.display(), onUnauthorized, 5000)
  const [wipeWord, setWipeWord] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const action = useAction(onUnauthorized)
  const current = snapshot.data?.game ?? null

  const act = async (label: string, request: () => Promise<Game>) => {
    setDone(null)
    const next = await action.run(request)
    if (next) {
      setDone(label)
      // The poll would catch up in a few seconds; reload so the buttons follow at once.
      snapshot.reload()
    }
  }

  if (!current) {
    return <Panel heading="Game">{snapshot.error ?? 'Loading…'}</Panel>
  }

  const { status } = current
  return (
    <Panel heading="Game">
      <div className="bb-admin__sections">
        <p className="bb-admin__state" data-status={status}>
          {STATUS_TEXT[status]}
          {current.pauseKind === 'scheduled' && ' (time of peace)'}
        </p>
        <ul className="bb-admin__muted">
          {current.resumesAt !== null && <li>Fights are back at {formatDateTime(current.resumesAt)}</li>}
          {current.nextFlagResetAt !== null && <li>Next flag reset at {formatDateTime(current.nextFlagResetAt)}</li>}
          {current.nextPeaceAt !== null && <li>Next time of peace at {formatDateTime(current.nextPeaceAt)}</li>}
          {current.endsAt !== null && <li>The game ends at {formatDateTime(current.endsAt)}</li>}
        </ul>

        <div className="bb-admin__row">
          <Button disabled={action.busy || status !== 'not_started'} onClick={() => act('Started', () => api.startGame())}>
            Start
          </Button>
          <Button
            variant="secondary"
            disabled={action.busy || status !== 'running'}
            onClick={() => act('Paused; running fights were cancelled', () => api.pauseGame())}
          >
            Pause
          </Button>
          <Button
            disabled={action.busy || status !== 'paused'}
            onClick={() => act('Resumed; flags and cooldowns were cleared', () => api.resumeGame())}
          >
            Resume
          </Button>
          <Button
            variant="secondary"
            disabled={action.busy}
            onClick={() => act('Map reset: flags and cooldowns cleared, points kept', () => api.resetMap())}
          >
            Reset map
          </Button>
        </div>
        <p className="bb-admin__muted">
          Pausing and resetting the map cancel running fights without points or cooldowns. Resuming clears all flags and
          cooldowns; points stay.
        </p>

        <div className="bb-admin__row">
          <label htmlFor="wipe-word">Wipe the game: players, points and history. Type WIPE to confirm.</label>
          <input id="wipe-word" value={wipeWord} onChange={(e) => setWipeWord(e.target.value)} autoComplete="off" />
          <Button
            variant="danger"
            disabled={action.busy || wipeWord !== 'WIPE'}
            onClick={async () => {
              await act('Wiped. Settings, POIs, pools and tablets were kept', () => api.wipeGame({ confirm: wipeWord }))
              setWipeWord('')
            }}
          >
            Wipe game
          </Button>
        </div>

        {done && <p className="bb-admin__ok">{done}</p>}
        {action.error && (
          <p className="bb-admin__error" role="alert">
            {action.error}
          </p>
        )}
      </div>
    </Panel>
  )
}
