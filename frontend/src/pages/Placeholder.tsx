import { Panel } from '../components/ui/index.ts'

/** Stands in for a screen whose task (FE3 to FE7) has not landed yet. Removed with the last of them. */
export function Placeholder({ name }: { name: string }) {
  return (
    <Panel heading={name}>
      <p className="app__lead">This screen is not built yet.</p>
    </Panel>
  )
}
