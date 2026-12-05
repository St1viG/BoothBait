import { Button, Icon } from '../components/ui/index.ts'
import { useMuted } from '../hooks/useSound.ts'
import { soundSupported } from './sound.ts'
import './app-ui.css'

/**
 * Turns the game's sound effects on and off. The same setting on every screen that has one.
 * Nothing in the game depends on sound, so a browser that cannot play any shows no button.
 */
export function SoundToggle({ className }: { className?: string }) {
  const [muted, toggle] = useMuted()
  if (!soundSupported()) return null
  return (
    <Button
      variant="secondary"
      className={className ? `app-sound ${className}` : 'app-sound'}
      aria-label="Sound effects"
      aria-pressed={!muted}
      onClick={toggle}
    >
      <Icon name={muted ? 'mute' : 'sound'} />
    </Button>
  )
}
