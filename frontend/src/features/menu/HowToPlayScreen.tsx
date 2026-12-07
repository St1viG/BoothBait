import { PixelIcon } from '../../components/ui/PixelIcon.tsx'
import { MenuLink } from './MenuLink.tsx'
import './howToPlay.css'
import { isOnline } from '../../lib/mode.ts'

const VENUE_START = [
  'Scan the registration code at the JetBrains booth and register with a name and an email.',
  'Walk to a spot around the venue and scan its code with the scanner in the game. Others who scan in the next few seconds join your fight.',
]

/** The online demo's way in: no booth, no codes. */
const ONLINE_START = [
  'Pick a name. That is all it takes to play.',
  'Choose a spot on the Hub and tap its button to fight its boss. Others who tap it in the next few seconds join your fight.',
]

const RULES = [
  'Answer the questions fast. Right answers hurt the boss, wrong and missed ones hurt you.',
  "Kill the boss faster than the flag's holder to capture the flag. Flags you hold keep earning points.",
  'Dying or leaving a fight costs points. After a fight, that spot makes you wait before the next one.',
]

/** The rules in short, on parchment nailed to the boards. Numbers that the organizers can change are left out. */
export function HowToPlayScreen() {
  return (
    <div className="wood-board how-to-play">
      <header className="how-to-play__top">
        <MenuLink href="/" className="wood-btn wood-plank how-to-play__back" aria-label="Back to the main menu">
          <PixelIcon name="back" size={18} />
        </MenuLink>
        <div className="wood-paper wood-scroll how-to-play__title">
          <h1 className="wood-hd">How to play</h1>
        </div>
      </header>

      <section className="wood-paper wood-dog how-to-play__rules" aria-label="The rules">
        <span className="wood-tack" style={{ left: 22, top: 6 }} />
        <span className="wood-tack wood-tack--blue" style={{ right: 22, top: 6 }} />
        <ol>
          {[...(isOnline() ? ONLINE_START : VENUE_START), ...RULES].map((step, index) => (
            <li key={step}>
              <span className="wood-seal how-to-play__number" aria-hidden="true">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <MenuLink href="/" className="wood-btn wood-plank how-to-play__menu" role="button">
        Main menu
      </MenuLink>
    </div>
  )
}
