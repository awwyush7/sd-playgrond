import { useState } from 'react'
import { readStorage, writeStorage } from '../../utils/storage'

const HIDDEN_KEY = 'sd-playground-key-hidden'

const DOTS = [
  { color: '#22C55E', text: 'Request' },
  { color: '#F59E0B', text: 'Retry' },
  { color: '#EF4444', text: 'Failure' },
]

const LABELS = [
  ['RPS', 'requests finished per second'],
  ['ERR', 'how many of them failed'],
  ['P99', '99 of 100 are faster than this'],
  ['WAIT', 'requests waiting in line'],
  ['BUSY', 'workers or connections in use'],
  ['HIT', 'answered by the cache itself'],
]

// Explains the dots and the short labels on the nodes. It stays closed once the user has closed it.
export function CanvasKey() {
  const [open, setOpen] = useState(readStorage(HIDDEN_KEY) === null)
  const toggle = () => {
    writeStorage(HIDDEN_KEY, open ? '1' : null)
    setOpen(!open)
  }
  return (
    <div className="absolute bottom-4 left-4 z-10 rounded-md border border-white/15 bg-[#17181c] text-[13px] text-white/65 max-md:hidden">
      <button onClick={toggle} aria-expanded={open} className="w-full flex justify-between gap-8 px-3 py-2 text-white/85 hover:text-white">
        What the labels mean <span className="text-white/55">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div className="px-3 pb-3">
          <p className="flex gap-4">
            {DOTS.map(d => (
              <span key={d.text} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: d.color }} />{d.text}</span>
            ))}
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            {LABELS.map(([label, text]) => (
              <div key={label} className="contents"><dt className="font-mono text-[12px] leading-5 text-white/85">{label}</dt><dd>{text}</dd></div>
            ))}
          </dl>
        </div>
      )}
    </div>
  )
}
