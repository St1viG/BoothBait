import { useGame } from '../store/index.ts'

/** A strip above every screen that says why the game may not respond as the player expects. */
export function StatusBanner() {
  const status = useGame((state) => state.game?.status)
  const connection = useGame((state) => state.connection)
  const registered = useGame((state) => state.token !== null)
  const ready = useGame((state) => state.boot === 'ready')

  let text: string | null = null
  if (status === 'paused') text = 'The game is paused. No fights until it resumes.'
  else if (status === 'ended') text = 'The game is over. Thanks for playing!'
  else if (status === 'not_started') text = 'The game has not started yet.'
  else if (registered && ready && (connection === 'reconnecting' || connection === 'closed')) {
    text = 'Connection lost. Reconnecting; a running fight does not wait for you.'
  }

  return text ? (
    <p className="app__banner" role="status">
      {text}
    </p>
  ) : null
}
