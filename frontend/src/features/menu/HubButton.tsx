import { Button } from '../../components/ui/index.ts'
import { navigate } from '../../pages/router.ts'

/** The way from a page back to the Hub. */
export function HubButton() {
  return (
    <Button block onClick={() => navigate('/hub')}>
      Back to the hub
    </Button>
  )
}
