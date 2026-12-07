import { useState } from 'react'
import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { navigate } from '../../pages/router.ts'
import { useGame, useGameActions } from '../../store/index.ts'
import type { POI } from '../../types/index.ts'
import { describeScanError } from '../scan/index.ts'

/**
 * The online demo's way into a fight: a tap on the spot's button, where the venue scans its code.
 * The answer is kept like a scan's, so the same screens follow: the join window, the battle, or the
 * reason the server refused. Without a player yet, it leads to registration.
 */
export function FightButton({ poi, verb, sign = false }: { poi: POI; verb: string; sign?: boolean }) {
  const actions = useGameActions()
  const registered = useGame((state) => state.token !== null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = verb.charAt(0).toUpperCase() + verb.slice(1)

  async function fight() {
    if (!registered) {
      navigate('/register')
      return
    }
    setBusy(true)
    setError(null)
    // As after a scan: a new fight means the last result has been seen.
    actions.acknowledgeResult()
    try {
      await actions.fight(poi.id)
      navigate('/', { replace: true })
    } catch (failure) {
      setError(describeScanError(failure))
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className={sign ? 'wood-btn wood-sign spot-action__sign' : 'wood-btn wood-plank spot-action__scan'}
        onClick={() => void fight()}
        disabled={busy}
        aria-busy={busy}
        aria-label={sign ? `${label} ${poi.name}` : undefined}
      >
        {sign ? (
          <>
            {label}
            <PixelIcon name="next" size={10} />
          </>
        ) : (
          <>
            <PixelIcon name="play" size={20} color="#8fe3d6" />
            {busy ? 'Entering…' : label}
          </>
        )}
      </button>
      {error && (
        <p className="spot-action__wait" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
