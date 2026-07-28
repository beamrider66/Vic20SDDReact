import { lazy, Suspense, useState } from 'react'

const LazyHelpDialog = lazy(async () => {
  const module = await import('./HelpDialog')
  return { default: module.HelpDialog }
})

export function HelpButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        title="Open the complete Vic 20 Screen Designer guide"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        Help
      </button>
      {open ? (
        <Suspense fallback={null}>
          <LazyHelpDialog onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
