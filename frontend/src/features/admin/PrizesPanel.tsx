import { useEffect } from 'react'
import { Button, Icon, Panel } from '../../components/ui/index.ts'
import type { Prize } from '../../types'
import { formatDuration } from './format.ts'
import { useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'
import { SaveBar } from './SaveBar.tsx'
import { useConfigEditor } from './useConfigEditor.ts'

/** Prizes per leaderboard place, and who would win each right now. */
export function PrizesPanel(props: PanelProps) {
  const editor = useConfigEditor(props)
  const standings = useLoad(() => props.api.getPrizes(), props.onUnauthorized, 30_000)
  const { reload } = standings
  // A saved change of prizes shows at once, not with the next refresh.
  useEffect(() => {
    if (editor.saved) reload()
  }, [editor.saved, reload])
  const { draft } = editor
  if (!draft) return <Panel heading="Prizes">{editor.loadError ?? 'Loading…'}</Panel>

  const setPrizes = (prizes: Prize[]) => editor.change({ ...draft, prizes })
  const setPrize = (i: number, patch: Partial<Prize>) => setPrizes(draft.prizes.map((p, j) => (i === j ? { ...p, ...patch } : p)))

  return (
    <Panel heading="Prizes">
      <div className="bb-admin__sections">
        <p className="bb-admin__muted">A prize goes to the player who held its leaderboard place the longest.</p>
        {draft.prizes.map((prize, i) => (
          <div key={i} className="bb-admin__row">
            <label className="bb-admin__field">
              Place
              <input type="number" min={1} value={prize.place} onChange={(e) => setPrize(i, { place: Number(e.target.value) })} />
            </label>
            <label className="bb-admin__field">
              Prize
              <input value={prize.name} onChange={(e) => setPrize(i, { name: e.target.value })} />
            </label>
            <Button variant="secondary" onClick={() => setPrizes(draft.prizes.filter((_, j) => j !== i))}>
              Remove
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          onClick={() => setPrizes([...draft.prizes, { place: Math.max(0, ...draft.prizes.map((p) => p.place)) + 1, name: '' }])}
        >
          Add a prize
        </Button>
        <SaveBar editor={editor} />

        <section>
          <h3>Who wins now</h3>
          {standings.error && <p className="bb-admin__error">{standings.error}</p>}
          {standings.data?.places.length === 0 && <p className="bb-admin__muted">No prizes saved yet.</p>}
          {standings.data?.places.map((place) => (
            <div key={place.place}>
              <h4>
                Place {place.place}: {place.name}
              </h4>
              <table className="bb-admin__table">
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Held the place</th>
                    <th>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {place.standings.map((s) => (
                    <tr key={s.playerId}>
                      <td>
                        {s.username}
                        {place.winnerIds.includes(s.playerId) && <Icon name="trophy" size={18} label="wins now" />}
                      </td>
                      <td>{formatDuration(s.heldMs)}</td>
                      <td>{s.email ?? <span className="bb-admin__muted">none</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      </div>
    </Panel>
  )
}
