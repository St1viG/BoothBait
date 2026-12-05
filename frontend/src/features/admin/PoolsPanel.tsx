import { useState } from 'react'
import { Button, Panel } from '../../components/ui/index.ts'
import { useAction, useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'
import { checkPoolText } from './poolCheck.ts'

/** The question pools: how many questions per difficulty, each pool's questions, and replacing one. */
export function PoolsPanel({ api, onUnauthorized }: PanelProps) {
  const list = useLoad(() => api.listPools(), onUnauthorized)
  const [open, setOpen] = useState<string | null>(null)

  if (!list.data) return <Panel heading="Question pools">{list.error ?? 'Loading…'}</Panel>

  return (
    <Panel heading="Question pools">
      <div className="bb-admin__sections">
        <table className="bb-admin__table">
          <thead>
            <tr>
              <th>Boss</th>
              <th>Easy</th>
              <th>Medium</th>
              <th>Hard</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data.pools.map((pool) => (
              <tr key={pool.bossId}>
                <td>
                  {pool.bossName}
                  <br />
                  <small className="bb-admin__muted">{pool.bossId}</small>
                </td>
                <td>{pool.easy}</td>
                <td>{pool.medium}</td>
                <td>{pool.hard}</td>
                <td>
                  <Button variant="secondary" onClick={() => setOpen(open === pool.bossId ? null : pool.bossId)}>
                    {open === pool.bossId ? 'Close' : 'Open'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {open && (
          <PoolDetail key={open} bossId={open} api={api} onUnauthorized={onUnauthorized} onReplaced={list.reload} />
        )}
      </div>
    </Panel>
  )
}

interface PoolDetailProps extends PanelProps {
  bossId: string
  onReplaced: () => void
}

function PoolDetail({ bossId, api, onUnauthorized, onReplaced }: PoolDetailProps) {
  const pool = useLoad(() => api.getPool(bossId), onUnauthorized)
  const [text, setText] = useState('')
  const [replaced, setReplaced] = useState(false)
  const action = useAction(onUnauthorized)
  const check = text.trim() === '' ? null : checkPoolText(text, bossId)

  const replace = async () => {
    if (!check?.pool) return
    if (await action.run(() => api.putPool(bossId, check.pool!))) {
      setText('')
      setReplaced(true)
      pool.reload()
      onReplaced()
    }
  }

  return (
    <section className="bb-admin__sections">
      <h3>{pool.data?.bossName ?? bossId}</h3>

      <div className="bb-admin__field">
        <label htmlFor="pool-file">Replace the pool with a file in the format of backend/data/questions/README.md</label>
        <input
          id="pool-file"
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (file) setText(await file.text())
            setReplaced(false)
          }}
        />
        <textarea
          aria-label="Pool JSON"
          placeholder="…or paste the JSON here"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setReplaced(false)
          }}
        />
        {check && check.problems.length > 0 && <p className="bb-admin__error">{check.problems.join('\n')}</p>}
        {check?.pool && (
          <p className="bb-admin__ok">
            Looks good: {check.counts[0]} easy, {check.counts[1]} medium and {check.counts[2]} hard questions.
          </p>
        )}
        {action.error && (
          <p className="bb-admin__error" role="alert">
            {action.error}
          </p>
        )}
        {replaced && <p className="bb-admin__ok">Replaced. New rounds use the new questions.</p>}
        <div className="bb-admin__row">
          <Button variant="danger" disabled={!check?.pool || action.busy} onClick={replace}>
            Replace pool
          </Button>
        </div>
      </div>

      {pool.error && <p className="bb-admin__error">{pool.error}</p>}
      {pool.data?.questions.map((q) => (
        <div key={q.id} className="bb-admin__question">
          <small className="bb-admin__muted">
            {q.id} · difficulty {q.difficulty}
            {q.topic && ` · ${q.topic}`}
          </small>
          <p>{q.prompt}</p>
          {q.code && <pre>{q.code}</pre>}
          <p>
            <span className="bb-admin__ok">{q.answer}</span>
            <span className="bb-admin__muted"> · {q.wrong.join(' · ')}</span>
          </p>
        </div>
      ))}
    </section>
  )
}
