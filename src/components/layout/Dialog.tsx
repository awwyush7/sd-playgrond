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
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-md border border-white/15 bg-[#17181c] p-0 text-white/75 backdrop:bg-black/60"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[19px] font-semibold text-white">{title}</h2>
          <button onClick={() => ref.current?.close()} className="text-[14px] text-white/60 hover:text-white">Close</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
