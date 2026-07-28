import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'

export function HistoryControls() {
  const session = useProjectSession()
  const { history } = useProjectSessionSnapshot()

  return (
    <div className="history-controls" aria-label="Project history">
      <button
        type="button"
        title={history.undoLabel === undefined ? 'Nothing to undo' : `Undo: ${history.undoLabel}`}
        disabled={!history.canUndo}
        onClick={() => session.undo()}
      >
        Undo
      </button>
      <button
        type="button"
        title={history.redoLabel === undefined ? 'Nothing to redo' : `Redo: ${history.redoLabel}`}
        disabled={!history.canRedo}
        onClick={() => session.redo()}
      >
        Redo
      </button>
    </div>
  )
}
