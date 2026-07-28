import type { CharacterBitmapOperation } from '../../domain/characterOperations'

export interface CharacterOperationsPanelProps {
  readonly canPaste: boolean
  readonly canRotate: boolean
  readonly showGrid: boolean
  readonly onCopy: () => void
  readonly onPaste: () => void
  readonly onRevert: () => void
  readonly onOperation: (operation: CharacterBitmapOperation) => void
  readonly onShowGridChange: (showGrid: boolean) => void
}

export function CharacterOperationsPanel({
  canPaste,
  canRotate,
  showGrid,
  onCopy,
  onPaste,
  onRevert,
  onOperation,
  onShowGridChange,
}: CharacterOperationsPanelProps) {
  return (
    <aside className="character-operations-panel" aria-label="Character bitmap operations">
      <fieldset>
        <legend>Operations</legend>
        <div className="character-operation-buttons">
          <button type="button" onClick={() => onOperation('clear')}>Clear</button>
          <button type="button" onClick={onCopy}>Copy</button>
          <button type="button" disabled={!canPaste} onClick={onPaste}>Paste</button>
          <button type="button" onClick={() => onOperation('invert')}>Invert</button>
          <button type="button" onClick={onRevert}>Revert</button>
        </div>
      </fieldset>
      <fieldset>
        <legend>Flip</legend>
        <div className="character-operation-buttons two-column">
          <button
            type="button"
            onClick={() => onOperation('flip-horizontal')}
          >
            Horizontal
          </button>
          <button
            type="button"
            onClick={() => onOperation('flip-vertical')}
          >
            Vertical
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend>Rotate</legend>
        <div className="character-operation-buttons two-column">
          <button
            type="button"
            disabled={!canRotate}
            title={canRotate ? 'Rotate clockwise' : 'Rotation requires an 8×8 character'}
            onClick={() => onOperation('rotate-clockwise')}
          >
            +90
          </button>
          <button
            type="button"
            disabled={!canRotate}
            title={canRotate ? 'Rotate counterclockwise' : 'Rotation requires an 8×8 character'}
            onClick={() => onOperation('rotate-counterclockwise')}
          >
            −90
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend>Shift</legend>
        <div className="character-shift-buttons">
          <button type="button" onClick={() => onOperation('shift-up')}>Up</button>
          <button type="button" onClick={() => onOperation('shift-down')}>Down</button>
          <button type="button" onClick={() => onOperation('shift-left')}>Left</button>
          <button type="button" onClick={() => onOperation('shift-right')}>Right</button>
        </div>
      </fieldset>
      <label className="checkbox-control character-grid-toggle">
        <input
          type="checkbox"
          checked={showGrid}
          onChange={(event) => onShowGridChange(event.currentTarget.checked)}
        />
        <span>Show grid</span>
      </label>
    </aside>
  )
}
