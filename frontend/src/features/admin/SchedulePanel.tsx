import { Button, Panel } from '../../components/ui/index.ts'
import type { PeaceWindow } from '../../types'
import { fromLocalInput, toLocalInput } from './configFields.ts'
import { formatDuration } from './format.ts'
import type { PanelProps } from './panelProps.ts'
import { SaveBar } from './SaveBar.tsx'
import { useConfigEditor } from './useConfigEditor.ts'

/** Times of peace, which work like a pause, and the end of the game. */
export function SchedulePanel(props: PanelProps) {
  const editor = useConfigEditor(props)
  const { draft } = editor
  if (!draft) return <Panel heading="Schedule">{editor.loadError ?? 'Loading…'}</Panel>

  const { schedule } = draft
  const setSchedule = (patch: Partial<typeof schedule>) => editor.change({ ...draft, schedule: { ...schedule, ...patch } })
  const setWindow = (i: number, patch: Partial<PeaceWindow>) =>
    setSchedule({ peaceWindows: schedule.peaceWindows.map((w, j) => (i === j ? { ...w, ...patch } : w)) })
  const cutoff = formatDuration(draft.rounds.fightCutoffMs)

  return (
    <Panel heading="Schedule">
      <div className="bb-admin__sections">
        <section>
          <h3>Times of peace</h3>
          <p className="bb-admin__muted">
            A time of peace works like a pause: running fights are cancelled, and flags and cooldowns are cleared when
            it ends. No new fights start {cutoff} before it.
          </p>
          {schedule.peaceWindows.map((window, i) => (
            <div key={i} className="bb-admin__row">
              <label className="bb-admin__field">
                From
                <input
                  type="datetime-local"
                  value={toLocalInput(window.startAt)}
                  onChange={(e) => setWindow(i, { startAt: fromLocalInput(e.target.value) ?? window.startAt })}
                />
              </label>
              <label className="bb-admin__field">
                Until
                <input
                  type="datetime-local"
                  value={toLocalInput(window.endAt)}
                  onChange={(e) => setWindow(i, { endAt: fromLocalInput(e.target.value) ?? window.endAt })}
                />
              </label>
              <span className="bb-admin__muted">{formatDuration(window.endAt - window.startAt)}</span>
              <Button
                variant="secondary"
                onClick={() => setSchedule({ peaceWindows: schedule.peaceWindows.filter((_, j) => j !== i) })}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            onClick={() => {
              const start = Math.ceil(Date.now() / 3_600_000) * 3_600_000
              setSchedule({ peaceWindows: [...schedule.peaceWindows, { startAt: start, endAt: start + 30 * 60_000 }] })
            }}
          >
            Add a time of peace
          </Button>
        </section>

        <section>
          <h3>End of the game</h3>
          <label className="bb-admin__field">
            The game ends at
            <input
              type="datetime-local"
              value={schedule.gameEndAt === null ? '' : toLocalInput(schedule.gameEndAt)}
              onChange={(e) => setSchedule({ gameEndAt: fromLocalInput(e.target.value) })}
            />
            <small>Leave empty for no scheduled end. No new fights start {cutoff} before it.</small>
          </label>
        </section>

        <SaveBar editor={editor} />
      </div>
    </Panel>
  )
}
