import { Component, type ErrorInfo, type ReactNode, useEffect } from 'react'
import { Button, Panel } from '../components/ui/index.ts'

/** What the player sees while a screen's code is still downloading. It tells the app, so focus waits for the screen. */
export function ScreenPending({ onPending }: { onPending: (pending: boolean) => void }) {
  useEffect(() => {
    onPending(true)
    return () => onPending(false)
  }, [onPending])
  return (
    <Panel heading="Loading">
      <p className="app__lead app-busy" role="status">
        One moment…
      </p>
    </Panel>
  )
}

/** Shown when a screen could not be loaded or crashed. A reload brings the game back from the server. */
export function ScreenFailed() {
  return (
    <Panel heading="This screen did not load">
      <div className="app__stack">
        <p className="app__error" role="alert">
          Check your connection and try again. Your fight and your points are kept on the server.
        </p>
        <Button block onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    </Panel>
  )
}

interface BoundaryState {
  failed: boolean
}

/** Catches a screen that failed to download (the venue's wifi drops often) or to render, so the page is never left blank. */
export class ScreenBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    return this.state.failed ? <ScreenFailed /> : this.props.children
  }
}
