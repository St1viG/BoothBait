import { useGame } from '../store/index.ts'
import { pickBanner } from './banner.ts'

/** A strip above every screen that says why the game may not respond as the player expects. */
export function StatusBanner() {
  const banner = useGame(pickBanner)
  return banner ? (
    <p className="app__banner" data-floating={banner.floating} role="status">
      {banner.text}
    </p>
  ) : null
}
