import { useState } from 'react'
import type { Config } from '../../types'
import { configProblems } from './configFields.ts'
import { useAction, useLoad } from './hooks.ts'
import type { PanelProps } from './panelProps.ts'

export interface ConfigEditor {
  /** The settings being edited, or null while they load. */
  draft: Config | null
  loadError: string | null
  change: (next: Config) => void
  /** Whether the draft differs from what the server has. */
  dirty: boolean
  problems: string[]
  save: () => Promise<void>
  saving: boolean
  saveError: string | null
  saved: boolean
}

/**
 * Edits the whole Config, because `PUT /api/admin/config` replaces every
 * setting. Each panel loads it fresh, so it never sends back stale values of
 * another panel's settings.
 */
export function useConfigEditor({ api, onUnauthorized }: PanelProps): ConfigEditor {
  const loaded = useLoad(() => api.getConfig(), onUnauthorized)
  const [edited, setEdited] = useState<Config | null>(null)
  const [saved, setSaved] = useState(false)
  const action = useAction(onUnauthorized)
  const draft = edited ?? loaded.data
  const problems = draft ? configProblems(draft) : []

  return {
    draft,
    loadError: loaded.error,
    change: (next) => {
      setEdited(next)
      setSaved(false)
    },
    dirty: edited !== null && JSON.stringify(edited) !== JSON.stringify(loaded.data),
    problems,
    save: async () => {
      if (!draft || problems.length > 0) return
      const result = await action.run(() => api.putConfig(draft))
      if (result) {
        setEdited(null)
        setSaved(true)
        loaded.reload()
      }
    },
    saving: action.busy,
    saveError: action.error,
    saved,
  }
}
