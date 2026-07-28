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
          <button type="button" title="Clear every pixel in this character" onClick={() => onOperation('clear')}>Clear</button>
          <button type="button" title="Copy this character bitmap" onClick={onCopy}>Copy</button>
          <button type="button" disabled={!canPaste} title={canPaste ? 'Paste the copied bitmap into this character' : 'Copy a character bitmap first'} onClick={onPaste}>Paste</button>
          <button type="button" title="Invert every bit in this character" onClick={() => onOperation('invert')}>Invert</button>
          <button type="button" title="Restore this character from the VIC ROM" onClick={onRevert}>Revert</button>
        </div>
      </fieldset>
      <fieldset>
        <legend>Flip</legend>
        <div className="character-operation-buttons two-column">
          <button
            type="button"
            title="Mirror the character from left to right"
            onClick={() => onOperation('flip-horizontal')}
          >
            Horizontal
          </button>
          <button
            type="button"
            title="Mirror the character from top to bottom"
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
          <button type="button" title="Shift pixels up with wraparound" onClick={() => onOperation('shift-up')}>Up</button>
          <button type="button" title="Shift pixels down with wraparound" onClick={() => onOperation('shift-down')}>Down</button>
          <button type="button" title="Shift pixels left with wraparound" onClick={() => onOperation('shift-left')}>Left</button>
          <button type="button" title="Shift pixels right with wraparound" onClick={() => onOperation('shift-right')}>Right</button>
        </div>
      </fieldset>
      <label
        className="checkbox-control character-grid-toggle"
        title="Show or hide pixel boundaries in the character editor"
      >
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
