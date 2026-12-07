import { Button, Icon } from '../components/ui/index.ts'
import { isOnline } from './mode.ts'
import { navigate } from '../pages/router.ts'
import { loadScannerChunk, warm } from './screenChunks.ts'

/** Opens the in-app scanner. The online demo has none: a fight starts from a tap on a spot. */
export function ScanButton() {
  if (isOnline()) return null
  return (
    <Button
      block
      // The download starts as the finger lands, a moment before the tap is complete.
      onPointerDown={() => warm(loadScannerChunk)}
      onClick={() => navigate('/scanner')}
    >
      <Icon name="qr" /> Scan a rune stone
    </Button>
  )
}
