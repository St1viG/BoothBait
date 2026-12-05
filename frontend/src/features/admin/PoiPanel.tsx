import { type FormEvent, useState } from 'react'
import { Button, Panel } from '../../components/ui/index.ts'
import type { AdminPOI, Boss, PairingCodeResponse, POIRequest } from '../../types'
import { QrCode } from '../tablet/QrCode.tsx'
import { formatDateTime } from './format.ts'
import { useAction, useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'
import { emptyPoiDraft, type PoiDraft, poiDraftProblems, poiToDraft, draftToRequest } from './poiDraft.ts'

/** Every POI: its boss, flag, map position and tablet. */
export function PoiPanel({ api, onUnauthorized }: PanelProps) {
  const list = useLoad(() => api.listPOIs(), onUnauthorized)
  const action = useAction(onUnauthorized)
  const [draft, setDraft] = useState<PoiDraft | null>(null)
  const [pairing, setPairing] = useState<{ poiId: string; code: PairingCodeResponse } | null>(null)

  const save = async (id: string, request: POIRequest) => {
    if (await action.run(() => api.putPOI(id, request))) {
      setDraft(null)
      list.reload()
    }
  }

  const remove = async (poi: AdminPOI) => {
    if (!confirm(`Delete ${poi.name}? Its flag and stats go with it.`)) return
    await action.run(() => api.deletePOI(poi.id))
    list.reload()
  }

  const pair = async (poi: AdminPOI) => {
    const code = await action.run(() => api.createPairingCode(poi.id))
    if (code) setPairing({ poiId: poi.id, code })
  }

  if (!list.data) return <Panel heading="POIs">{list.error ?? 'Loading…'}</Panel>
  const { pois, bosses } = list.data
  const booth = pois.find((p) => p.boothUrl)

  return (
    <Panel heading="POIs">
      <div className="bb-admin__sections">
        <table className="bb-admin__table">
          <thead>
            <tr>
              <th>POI</th>
              <th>Boss</th>
              <th>Flag</th>
              <th>Map</th>
              <th>Tablet</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pois.map((poi) => (
              <tr key={poi.id}>
                <td>
                  {poi.name}
                  <br />
                  <small className="bb-admin__muted">
                    {poi.id}
                    {poi.kind === 'booth' && ' · booth'}
                  </small>
                </td>
                <td>{bossName(bosses, poi.bossId) ?? <span className="bb-admin__muted">none</span>}</td>
                <td>{poi.capturable ? 'yes' : 'no'}</td>
                <td>
                  {poi.mapX.toFixed(2)}, {poi.mapY.toFixed(2)}
                </td>
                <td>
                  {poi.tabletPaired ? 'paired' : <span className="bb-admin__muted">not paired</span>}
                  {pairing?.poiId === poi.id && (
                    <p>
                      <span className="bb-admin__code">{pairing.code.pairingCode}</span>
                      <br />
                      <small className="bb-admin__muted">
                        Type it at /tablet before {formatDateTime(pairing.code.expiresAt)}
                      </small>
                    </p>
                  )}
                </td>
                <td>
                  <div className="bb-admin__row">
                    <Button variant="secondary" onClick={() => setDraft(poiToDraft(poi))}>
                      Edit
                    </Button>
                    <Button variant="secondary" disabled={action.busy} onClick={() => pair(poi)}>
                      Pair tablet
                    </Button>
                    <Button variant="danger" disabled={action.busy} onClick={() => remove(poi)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {action.error && (
          <p className="bb-admin__error" role="alert">
            {action.error}
          </p>
        )}

        {draft ? (
          <PoiForm draft={draft} bosses={bosses} busy={action.busy} onChange={setDraft} onCancel={() => setDraft(null)} onSave={save} />
        ) : (
          <Button onClick={() => setDraft(emptyPoiDraft())}>Add a POI</Button>
        )}

        {booth?.boothUrl && (
          <div>
            <h3>Booth code</h3>
            <p className="bb-admin__muted">Print this at the booth. Scanning it registers new players.</p>
            <QrCode value={booth.boothUrl} label="Booth registration code" className="bb-admin__booth-qr" />
            <p>
              <code>{booth.boothUrl}</code>
            </p>
          </div>
        )}
      </div>
    </Panel>
  )
}

function bossName(bosses: Boss[], id: string | null): string | null {
  if (id === null) return null
  return bosses.find((b) => b.id === id)?.name ?? id
}

interface PoiFormProps {
  draft: PoiDraft
  bosses: Boss[]
  busy: boolean
  onChange: (draft: PoiDraft) => void
  onCancel: () => void
  onSave: (id: string, request: POIRequest) => void
}

function PoiForm({ draft, bosses, busy, onChange, onCancel, onSave }: PoiFormProps) {
  const problems = poiDraftProblems(draft)
  const set = (patch: Partial<PoiDraft>) => onChange({ ...draft, ...patch })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (problems.length === 0) onSave(draft.id, draftToRequest(draft))
  }

  return (
    <form onSubmit={submit} className="bb-admin__sections">
      <h3>{draft.isNew ? 'New POI' : `Edit ${draft.name}`}</h3>
      <div className="bb-admin__grid">
        <label className="bb-admin__field">
          Id
          <input value={draft.id} disabled={!draft.isNew} onChange={(e) => set({ id: e.target.value })} />
          <small>Lower case letters, digits and hyphens. It cannot change later.</small>
        </label>
        <label className="bb-admin__field">
          Name
          <input value={draft.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label className="bb-admin__field">
          Kind
          <select value={draft.kind} onChange={(e) => set({ kind: e.target.value as PoiDraft['kind'] })}>
            <option value="spot">Spot with a boss</option>
            <option value="booth">Our booth (registration)</option>
          </select>
        </label>
        <label className="bb-admin__field">
          Boss
          <select value={draft.bossId} onChange={(e) => set({ bossId: e.target.value })}>
            <option value="">No boss</option>
            {bosses.map((boss) => (
              <option key={boss.id} value={boss.id}>
                {boss.name}
              </option>
            ))}
          </select>
        </label>
        <label className="bb-admin__field">
          Map position across (0 to 1)
          <input type="number" step="0.01" min="0" max="1" value={draft.mapX} onChange={(e) => set({ mapX: e.target.value })} />
        </label>
        <label className="bb-admin__field">
          Map position down (0 to 1)
          <input type="number" step="0.01" min="0" max="1" value={draft.mapY} onChange={(e) => set({ mapY: e.target.value })} />
        </label>
        <label className="bb-admin__row">
          <input type="checkbox" checked={draft.capturable} onChange={(e) => set({ capturable: e.target.checked })} />
          Has a flag to capture
        </label>
      </div>
      {problems.length > 0 && <p className="bb-admin__error">{problems.join('\n')}</p>}
      <div className="bb-admin__row">
        <Button type="submit" disabled={busy || problems.length > 0}>
          Save
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
