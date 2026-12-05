import App from '../../App.tsx'
import { GameProvider } from '../../store/index.ts'
import { createTestGame } from './testGame.ts'
import { TestMenu } from './TestMenu.tsx'

// Loaded only when test mode is asked for, and then once: StrictMode would build a component's game twice.
const { store, mock } = createTestGame()
// The console switches of the mock, such as `bbMock.correctChoice()`.
window.bbMock = mock.control

/** The player app in test mode. */
export default function TestApp() {
  return (
    <GameProvider store={store}>
      <App home={<TestMenu />} />
    </GameProvider>
  )
}
