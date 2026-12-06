import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Full-viewport variant for the enlarged preview. */
  fullscreen?: boolean
  initialFocusSelector?: string
}

/**
 * Modal built on the native <dialog> element: focus is trapped and Escape
 * closes it; focus returns to the opener automatically.
 */
export function Dialog({ open, onClose, title, children, fullscreen, initialFocusSelector }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      if (initialFocusSelector) d.querySelector<HTMLElement>(initialFocusSelector)?.focus()
    } else if (!open && d.open) d.close()
  }, [open, initialFocusSelector])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className={
        fullscreen
          ? 'm-0 h-dvh max-h-none w-screen max-w-none bg-stone-950 p-0 text-white backdrop:bg-black/80'
          : 'm-auto w-[min(34rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-stone-900/50'
      }
    >
      {open && (
        <div className={fullscreen ? 'flex h-full flex-col' : 'p-5 sm:p-6'}>
          {!fullscreen && (
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 className="text-lg font-semibold">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="-m-2 rounded-md p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                aria-label="Close"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          )}
          {children}
        </div>
      )}
    </dialog>
  )
}
