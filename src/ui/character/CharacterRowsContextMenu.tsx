import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type CharacterRowsMenuAction =
  | 'revert'
  | 'invert'
  | 'clear'
  | 'copy'
  | 'paste'
  | 'swap-pair'
  | 'select-all'
  | 'select-screen-selection'
  | 'smart-paste'
  | 'smart-pair-swap'
  | 'swap-bg-border'
  | 'swap-bg-character'
  | 'swap-bg-auxiliary'
  | 'swap-border-character'
  | 'swap-border-auxiliary'
  | 'swap-character-auxiliary'

export interface CharacterRowsOperationsMenuProps {
  readonly ownerDocument: Document
  readonly x: number
  readonly y: number
  readonly selectedCount: number
  readonly canPaste: boolean
  readonly canSelectScreenSelection: boolean
  readonly onAction: (action: CharacterRowsMenuAction) => void
  readonly onClose: () => void
}

export function CharacterRowsOperationsMenu({
  ownerDocument,
  x,
  y,
  selectedCount,
  canPaste,
  canSelectScreenSelection,
  onAction,
  onClose,
}: CharacterRowsOperationsMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x, y })

  useLayoutEffect(() => {
    const menu = menuRef.current
    const ownerWindow = ownerDocument.defaultView
    if (menu === null || ownerWindow === null) {
      return
    }
    const bounds = menu.getBoundingClientRect()
    const nextPosition = {
      x: Math.max(8, Math.min(x, ownerWindow.innerWidth - bounds.width - 8)),
      y: Math.max(8, Math.min(y, ownerWindow.innerHeight - bounds.height - 8)),
    }
    setPosition((current) =>
      current.x === nextPosition.x && current.y === nextPosition.y
        ? current
        : nextPosition,
    )
  }, [ownerDocument, x, y])

  useEffect(() => {
    menuRef.current
      ?.querySelector<HTMLButtonElement>('button:not(:disabled)')
      ?.focus()
    const closeOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        onClose()
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    const ownerWindow = ownerDocument.defaultView
    ownerDocument.addEventListener('pointerdown', closeOutside)
    ownerDocument.addEventListener('keydown', closeOnEscape)
    ownerWindow?.addEventListener('blur', onClose)
    return () => {
      ownerDocument.removeEventListener('pointerdown', closeOutside)
      ownerDocument.removeEventListener('keydown', closeOnEscape)
      ownerWindow?.removeEventListener('blur', onClose)
    }
  }, [onClose, ownerDocument])

  const action = (menuAction: CharacterRowsMenuAction) => () => {
    onAction(menuAction)
    onClose()
  }

  return createPortal(
    <div
      ref={menuRef}
      className="character-rows-operations-menu"
      role="menu"
      aria-label="Character row operations"
      style={{ left: position.x, top: position.y }}
    >
      <div className="character-context-heading">
        Rows <span>{selectedCount} selected</span>
      </div>
      <div className="character-context-grid three-column" role="group">
        <button role="menuitem" type="button" title="Restore selected character slots from VIC ROM" onClick={action('revert')}>Revert</button>
        <button role="menuitem" type="button" title="Invert every bit in the selected character slots" onClick={action('invert')}>Invert</button>
        <button role="menuitem" type="button" title="Clear every pixel in the selected character slots" onClick={action('clear')}>Clear</button>
        <button role="menuitem" type="button" title="Copy the selected character slots" onClick={action('copy')}>Copy</button>
        <button role="menuitem" type="button" disabled={!canPaste} title={canPaste ? 'Paste copied character slots here' : 'Copy character slots first'} onClick={action('paste')}>Paste</button>
        <button
          role="menuitem"
          type="button"
          disabled={selectedCount !== 2}
          title="Swap the bitmap data in exactly two selected character slots"
          onClick={action('swap-pair')}
        >
          Swap Pair
        </button>
      </div>
      <div className="character-context-grid two-column" role="group">
        <button role="menuitem" type="button" title="Select all character slots" onClick={action('select-all')}>Select All</button>
        <button
          role="menuitem"
          type="button"
          disabled={!canSelectScreenSelection}
          title="Select the character slots used by the current Screen selection"
          onClick={action('select-screen-selection')}
        >
          Select Screen Selection
        </button>
        <button
          role="menuitem"
          type="button"
          disabled={!canPaste}
          title="Paste rows and relocate matching references on every Screen"
          onClick={action('smart-paste')}
        >
          Smart Paste
        </button>
        <button
          role="menuitem"
          type="button"
          disabled={selectedCount !== 2}
          title="Swap two slots and their references on every Screen"
          onClick={action('smart-pair-swap')}
        >
          Smart Pair Swap
        </button>
      </div>
      <div className="character-context-heading">MC selector swap</div>
      <div className="character-context-grid three-column" role="group">
        <button role="menuitem" type="button" title="Swap Background and Border selectors in selected MC bitmaps" onClick={action('swap-bg-border')}>BG/BC</button>
        <button role="menuitem" type="button" title="Swap Background and Character selectors in selected MC bitmaps" onClick={action('swap-bg-character')}>BG/CHAR</button>
        <button role="menuitem" type="button" title="Swap Background and Auxiliary selectors in selected MC bitmaps" onClick={action('swap-bg-auxiliary')}>BG/AUX</button>
        <button role="menuitem" type="button" title="Swap Border and Character selectors in selected MC bitmaps" onClick={action('swap-border-character')}>BC/CHAR</button>
        <button role="menuitem" type="button" title="Swap Border and Auxiliary selectors in selected MC bitmaps" onClick={action('swap-border-auxiliary')}>BC/AUX</button>
        <button role="menuitem" type="button" title="Swap Character and Auxiliary selectors in selected MC bitmaps" onClick={action('swap-character-auxiliary')}>CHAR/AUX</button>
      </div>
    </div>,
    ownerDocument.body,
  )
}
