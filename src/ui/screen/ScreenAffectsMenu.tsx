import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  enabledScreenAffectCount,
  SCREEN_AFFECT_OPTIONS,
  type ScreenAffect,
  type ScreenAffects,
} from './affects'

export function ScreenAffectsMenu({
  ownerDocument,
  x,
  y,
  affects,
  onToggle,
  onClose,
}: {
  readonly ownerDocument: Document
  readonly x: number
  readonly y: number
  readonly affects: ScreenAffects
  readonly onToggle: (affect: ScreenAffect) => void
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
    const next = {
      x: Math.max(8, Math.min(x, ownerWindow.innerWidth - bounds.width - 8)),
      y: Math.max(8, Math.min(y, ownerWindow.innerHeight - bounds.height - 8)),
    }
    setPosition((current) =>
      current.x === next.x && current.y === next.y ? current : next,
    )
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

  const enabledCount = enabledScreenAffectCount(affects)

  return createPortal(
    <div
      ref={menuRef}
      className="screen-affects-menu"
      role="menu"
      aria-label="Attributes affected by Draw, Paste, and Fill"
      style={{ left: position.x, top: position.y }}
    >
      <div className="screen-affects-heading">Draw, Paste and Fill affect</div>
      {SCREEN_AFFECT_OPTIONS.map(({ id, label }) => {
        const cannotDisable = affects[id] && enabledCount === 1
        return (
          <button
            key={id}
            type="button"
            role="menuitemcheckbox"
            aria-checked={affects[id]}
            disabled={cannotDisable}
            title={cannotDisable
              ? 'At least one attribute must remain enabled'
              : `${affects[id] ? 'Exclude' : 'Include'} ${label} when drawing, pasting, and filling`}
            onClick={() => onToggle(id)}
          >
            <span
              className={affects[id] ? 'checked' : undefined}
              aria-hidden="true"
            />
            {label}
          </button>
        )
      })}
    </div>,
    ownerDocument.body,
  )
}
