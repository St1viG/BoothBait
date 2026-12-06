import { type FormEvent, type ReactNode, useState } from 'react'
import { Button, Panel } from '../../components/ui/index.ts'
import type { AdminPOI, Boss, PairingCodeResponse, POIRequest } from '../../types'
import { PlacementMap } from '../map/index.ts'
import { QrCode } from '../tablet/QrCode.tsx'
import { formatDateTime } from './format.ts'
import { useAction, useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'
import { emptyPoiDraft, MAX_HINT, type PoiDraft, poiDraftProblems, poiToDraft, draftToRequest } from './poiDraft.ts'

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
                    {poi.hint && ` · ${poi.hint}`}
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
          <PoiForm draft={draft} bosses={bosses} others={pois.filter((p) => p.id !== draft.id)} busy={action.busy} onChange={setDraft} onCancel={() => setDraft(null)} onSave={save} />
        ) : (
          <Button onClick={() => setDraft(emptyPoiDraft())}>Add a POI</Button>
        )}

        {booth?.boothUrl && (
          <div>
            <h3>Booth code</h3>
            <p className="bb-admin__muted">The fight at the booth. Players register from a QR code of this address with the path /register.</p>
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
  /** The other POIs, to place this one among them. */
  others: AdminPOI[]
  busy: boolean
  onChange: (draft: PoiDraft) => void
  onCancel: () => void
  onSave: (id: string, request: POIRequest) => void
}

function PoiForm({ draft, bosses, others, busy, onChange, onCancel, onSave }: PoiFormProps) {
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
        <Field id="poi-id" label="Id" help="Lower case letters, digits and hyphens. It cannot change later.">
          <input id="poi-id" aria-describedby="poi-id-help" value={draft.id} disabled={!draft.isNew} onChange={(e) => set({ id: e.target.value })} />
        </Field>
        <Field id="poi-name" label="Name">
          <input id="poi-name" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field id="poi-hint" label="Hint" help="How players find the spot, for example “next to the café, 1st floor”.">
          <input id="poi-hint" aria-describedby="poi-hint-help" maxLength={MAX_HINT} value={draft.hint} onChange={(e) => set({ hint: e.target.value })} />
        </Field>
        <Field id="poi-kind" label="Kind">
          <select id="poi-kind" value={draft.kind} onChange={(e) => set({ kind: e.target.value as PoiDraft['kind'] })}>
            <option value="spot">Spot with a boss</option>
            <option value="booth">Our booth (registration)</option>
          </select>
        </Field>
        <Field id="poi-boss" label="Boss">
          <select id="poi-boss" value={draft.bossId} onChange={(e) => set({ bossId: e.target.value })}>
            <option value="">No boss</option>
            {bosses.map((boss) => (
              <option key={boss.id} value={boss.id}>
                {boss.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="poi-x" label="Map position across (0 to 1)">
          <input id="poi-x" type="number" step="0.01" min="0" max="1" value={draft.mapX} onChange={(e) => set({ mapX: e.target.value })} />
        </Field>
        <Field id="poi-y" label="Map position down (0 to 1)">
          <input id="poi-y" type="number" step="0.01" min="0" max="1" value={draft.mapY} onChange={(e) => set({ mapY: e.target.value })} />
        </Field>
        <label className="bb-admin__row">
          <input type="checkbox" checked={draft.capturable} onChange={(e) => set({ capturable: e.target.checked })} />
          Has a flag to capture
        </label>
      </div>
      <div className="bb-admin__placement">
        <p className="bb-admin__muted">Tap the map to place the spot.</p>
        <PlacementMap others={others} x={Number(draft.mapX)} y={Number(draft.mapY)} onPlace={(x, y) => set({ mapX: String(x), mapY: String(y) })} />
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

/**
 * A labelled form field. The label is tied to the control by id rather than
 * wrapping it, so a select's options do not become part of its name.
 */
function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: ReactNode }) {
  return (
    <div className="bb-admin__field">
      <label htmlFor={id}>{label}</label>
      {children}
      {help && <small id={`${id}-help`}>{help}</small>}
    </div>
  )
}
