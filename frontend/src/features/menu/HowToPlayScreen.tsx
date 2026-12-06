import { Panel } from '../../components/ui/index.ts'
import { MenuButton } from './MenuButton.tsx'
import './menu.css'

/** The rules in short. Numbers that the organizers can change are left out. */
export function HowToPlayScreen() {
  return (
    <>
      <h1 className="app__title">How to play</h1>
      <Panel>
        <ol className="menu-steps">
          <li>Scan the registration code at the JetBrains booth and register with a name and an email.</li>
          <li>Walk to a spot around the venue and scan its code with the scanner in the game. Others who scan in the next few seconds join your fight.</li>
          <li>Answer the questions fast. Right answers hurt the boss, wrong and missed ones hurt you.</li>
          <li>Kill the boss faster than the flag's holder to capture the flag. Flags you hold keep earning points.</li>
          <li>Dying or leaving a fight costs points. After a fight, that spot makes you wait before the next one.</li>
        </ol>
      </Panel>
      <MenuButton />
    </>
  )
}
