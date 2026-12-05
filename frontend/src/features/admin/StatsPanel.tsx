import { Panel } from '../../components/ui/index.ts'
import { useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'

/** Live numbers, refreshed every 5 seconds: players, fights and captures per POI. */
export function StatsPanel({ api, onUnauthorized }: PanelProps) {
  const stats = useLoad(() => api.getStats(), onUnauthorized, 5000)
  const pois = useLoad(() => api.listPOIs(), onUnauthorized)
  if (!stats.data) return <Panel heading="Live stats">{stats.error ?? 'Loading…'}</Panel>

  const name = (id: string) => pois.data?.pois.find((p) => p.id === id)?.name ?? id
  const total = (key: 'fights' | 'captures') => stats.data!.pois.reduce((sum, p) => sum + p[key], 0)

  return (
    <Panel heading="Live stats">
      <div className="bb-admin__sections">
        <div className="bb-admin__row">
          <span className="bb-admin__state">{stats.data.players} players</span>
          <span className="bb-admin__state">{stats.data.activeRounds} fights now</span>
          <span className="bb-admin__state">{total('fights')} fights</span>
          <span className="bb-admin__state">{total('captures')} captures</span>
        </div>
        <table className="bb-admin__table">
          <thead>
            <tr>
              <th>POI</th>
              <th>Players</th>
              <th>Fights</th>
              <th>Captures</th>
            </tr>
          </thead>
          <tbody>
            {stats.data.pois.map((p) => (
              <tr key={p.poiId}>
                <td>{name(p.poiId)}</td>
                <td>{p.players}</td>
                <td>{p.fights}</td>
                <td>{p.captures}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {stats.error && <p className="bb-admin__error">{stats.error}</p>}
      </div>
    </Panel>
  )
}
