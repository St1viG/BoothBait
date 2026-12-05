import { Button } from '../../components/ui/index.ts'
import { navigate } from '../../pages/router.ts'

/** The way back from a page to the title menu. */
export function MenuButton() {
  return (
    <Button variant="secondary" block onClick={() => navigate('/')}>
      Main menu
    </Button>
  )
}
