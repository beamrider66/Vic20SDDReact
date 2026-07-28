import { useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import helpMarkdown from '../../docs/HELP.md?raw'

export const HELP_MARKDOWN = helpMarkdown

export function HelpDialog({ onClose }: { readonly onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog === null) {
      return
    }
    dialog.showModal()
    return () => {
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="help-dialog"
      aria-labelledby="help-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="help-dialog-shell">
        <header className="help-dialog-header">
          <strong id="help-dialog-title">Help</strong>
          <button
            type="button"
            className="secondary"
            title="Close help (Esc)"
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <article className="help-content">
          <ReactMarkdown>{HELP_MARKDOWN}</ReactMarkdown>
        </article>
      </div>
    </dialog>
  )
}
