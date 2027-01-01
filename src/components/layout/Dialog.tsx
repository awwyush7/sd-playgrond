import { useEffect, useRef, type ReactNode } from 'react'

// Uses the browser's own dialog, which handles focus, Escape and the backdrop
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return (
    <dialog
      ref={ref} onClose={onClose} aria-label={title}
      onClick={e => { if (e.target === ref.current) ref.current?.close() }}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[8px] border border-line-strong bg-plate p-0 text-ink-2 backdrop:bg-black/45"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="display text-[24px] leading-tight text-ink">{title}</h2>
          <button onClick={() => ref.current?.close()} className="text-[14px] text-ink-2 hover:text-ink">Close</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
