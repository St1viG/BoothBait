import { Button, Panel } from '../../components/ui/index.ts'
import type { Config, CritTier } from '../../types'
import { CONFIG_FIELDS, CONFIG_SECTIONS, readField, UNIT_LABELS, writeField } from './configFields.ts'
import { useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'
import { SaveBar } from './SaveBar.tsx'
import { useConfigEditor } from './useConfigEditor.ts'

/** Every number setting: rounds, combat, crits, boss health and points. */
export function SettingsPanel(props: PanelProps) {
  const editor = useConfigEditor(props)
  const pools = useLoad(() => props.api.listPools(), props.onUnauthorized)
  const { draft } = editor
  if (!draft) return <Panel heading="Settings">{editor.loadError ?? 'Loading…'}</Panel>

  const setCombat = (patch: Partial<Config['combat']>) => editor.change({ ...draft, combat: { ...draft.combat, ...patch } })
  const setTier = (i: number, patch: Partial<CritTier>) =>
    setCombat({ critTiers: draft.combat.critTiers.map((t, j) => (i === j ? { ...t, ...patch } : t)) })

  return (
    <Panel heading="Settings">
      <div className="bb-admin__sections">
        {CONFIG_SECTIONS.map((section) => (
          <section key={section.id}>
            <h3>{section.title}</h3>
            <div className="bb-admin__grid">
              {CONFIG_FIELDS.filter((f) => f.section === section.id).map((field) => (
                <label key={field.key} className="bb-admin__field">
                  {field.label}
                  {UNIT_LABELS[field.unit] && ` (${UNIT_LABELS[field.unit]})`}
                  <input
                    type="number"
                    step="any"
                    min={field.min}
                    value={Number.isNaN(readField(draft, field)) ? '' : readField(draft, field)}
                    onChange={(e) => editor.change(writeField(draft, field, e.target.value === '' ? NaN : Number(e.target.value)))}
                  />
                  {field.help && <small>{field.help}</small>}
                </label>
              ))}
            </div>
          </section>
        ))}

        <section>
          <h3>Crits</h3>
          <p className="bb-admin__muted">A correct answer that brings the stacks to a tier deals its damage instead.</p>
          {draft.combat.critTiers.map((tier, i) => (
            <div key={i} className="bb-admin__row">
              <label className="bb-admin__field">
                From stacks
                <input type="number" min={1} value={tier.minStacks} onChange={(e) => setTier(i, { minStacks: Number(e.target.value) })} />
              </label>
              <label className="bb-admin__field">
                Damage
                <input type="number" min={1} value={tier.damage} onChange={(e) => setTier(i, { damage: Number(e.target.value) })} />
              </label>
              <Button variant="secondary" onClick={() => setCombat({ critTiers: draft.combat.critTiers.filter((_, j) => j !== i) })}>
                Remove
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            onClick={() => {
              const last = draft.combat.critTiers.at(-1)
              setCombat({ critTiers: [...draft.combat.critTiers, { minStacks: (last?.minStacks ?? 0) + 3, damage: (last?.damage ?? draft.combat.correctDamage) + 5 }] })
            }}
          >
            Add a crit
          </Button>
        </section>

        <section>
          <h3>Health per boss</h3>
          <p className="bb-admin__muted">Leave empty to use the boss health above ({draft.combat.bossHealth}).</p>
          <div className="bb-admin__grid">
            {(pools.data?.pools ?? []).map((pool) => (
              <label key={pool.bossId} className="bb-admin__field">
                {pool.bossName}
                <input
                  type="number"
                  min={1}
                  value={draft.combat.bossHealthByBoss[pool.bossId] ?? ''}
                  onChange={(e) => {
                    const byBoss = { ...draft.combat.bossHealthByBoss }
                    if (e.target.value === '') delete byBoss[pool.bossId]
                    else byBoss[pool.bossId] = Number(e.target.value)
                    setCombat({ bossHealthByBoss: byBoss })
                  }}
                />
              </label>
            ))}
          </div>
        </section>

        <SaveBar editor={editor} />
      </div>
    </Panel>
  )
}
