import { Button } from '../../components/ui/index.ts'
import type { ConfigEditor } from './useConfigEditor.ts'

/** Problems, the save button and the result, under every settings form. */
export function SaveBar({ editor }: { editor: ConfigEditor }) {
  return (
    <div className="bb-admin__sections">
      {editor.problems.length > 0 && <p className="bb-admin__error">{editor.problems.join('\n')}</p>}
      {editor.saveError && (
        <p className="bb-admin__error" role="alert">
          {editor.saveError}
        </p>
      )}
      <div className="bb-admin__row">
        <Button
          onClick={() => void editor.save()}
          disabled={editor.saving || !editor.dirty || editor.problems.length > 0}
        >
          {editor.saving ? 'Saving…' : 'Save'}
        </Button>
        {editor.saved && !editor.dirty && <span className="bb-admin__ok">Saved. Running rounds keep their old settings.</span>}
        {editor.dirty && <span className="bb-admin__muted">Unsaved changes</span>}
      </div>
    </div>
  )
}
