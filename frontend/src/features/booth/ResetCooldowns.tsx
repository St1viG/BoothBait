import { useEffect, useState } from 'react'

export interface ResetCooldownsProps {
  /** Clears every player's cooldowns; rejects when the server refuses. */
  onReset: () => Promise<void>
}

type Phase = 'idle' | 'busy' | 'done' | 'failed'

const LABELS: Record<Phase, string> = {
  idle: 'Reset cooldowns',
  busy: 'Resetting…',
  done: 'Cooldowns cleared',
  failed: 'Reset failed, try again',
}

/** How long the answer stays on the button. */
const SHOWN_MS = 3_000

/**
 * The demo's button: every player may fight every boss again at once. Flags, points and the
 * fights that are on stay.
 */
export function ResetCooldowns({ onReset }: ResetCooldownsProps) {
  const [phase, setPhase] = useState<Phase>('idle')

  useEffect(() => {
    if (phase !== 'done' && phase !== 'failed') return
    const timer = setTimeout(() => setPhase('idle'), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [phase])

  const reset = () => {
    setPhase('busy')
    onReset().then(
      () => setPhase('done'),
      () => setPhase('failed'),
    )
  }

  return (
    <button type="button" className="booth-reset" data-phase={phase} disabled={phase === 'busy'} onClick={reset}>
      <span aria-live="polite">{LABELS[phase]}</span>
    </button>
  )
}
