import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { SpriteLayoutDirection } from './sprites'

export function ScreenSpritesMenu({
  ownerDocument,
  x,
  y,
  startCharacter,
  onLayout,
  onEditAsBitmap,
  onClose,
}: {
  readonly ownerDocument: Document
  readonly x: number
  readonly y: number
  readonly startCharacter: number
  readonly onLayout: (direction: SpriteLayoutDirection) => void
  readonly onEditAsBitmap: () => void
  readonly onClose: () => void
}) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x, y })

  useLayoutEffect(() => {
    const menu = menuRef.current
    const ownerWindow = ownerDocument.defaultView
    if (menu === null || ownerWindow === null) {
      return
    }
    const bounds = menu.getBoundingClientRect()
    setPosition({
      x: Math.max(8, Math.min(x, ownerWindow.innerWidth - bounds.width - 8)),
      y: Math.max(8, Math.min(y, ownerWindow.innerHeight - bounds.height - 8)),
    })
  }, [ownerDocument, x, y])

  useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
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

  const action = (callback: () => void) => () => {
    callback()
    onClose()
  }

  return createPortal(
    <div
      ref={menuRef}
      className="screen-sprites-menu"
      role="menu"
      aria-label="Graphics selection operations"
      style={{ left: position.x, top: position.y }}
    >
      <div className="screen-sprites-heading">
        Start character: <strong>{startCharacter}</strong>
      </div>
      <button
        type="button"
        role="menuitem"
        title="Assign consecutive characters across each selected row"
        onClick={action(() => onLayout('rows'))}
      >
        Layout Rows
      </button>
      <button
        type="button"
        role="menuitem"
        title="Assign consecutive characters down each selected column"
        onClick={action(() => onLayout('columns'))}
      >
        Layout Cols
      </button>
      <div className="screen-sprites-divider" />
      <button
        type="button"
        role="menuitem"
        title="Open the selected screen cells as one live bitmap"
        onClick={action(onEditAsBitmap)}
      >
        Edit as Bitmap
      </button>
    </div>,
    ownerDocument.body,
  )
}
