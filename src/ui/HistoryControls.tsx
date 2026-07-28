import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'

export function HistoryControls() {
  const session = useProjectSession()
  const { history } = useProjectSessionSnapshot()

  return (
    <div className="history-controls" aria-label="Project history">
      <button type="button" disabled={!history.canUndo} onClick={() => session.undo()}>
        Undo{history.undoLabel === undefined ? '' : `: ${history.undoLabel}`}
      </button>
      <button type="button" disabled={!history.canRedo} onClick={() => session.redo()}>
        Redo{history.redoLabel === undefined ? '' : `: ${history.redoLabel}`}
      </button>
    </div>
  )
}
