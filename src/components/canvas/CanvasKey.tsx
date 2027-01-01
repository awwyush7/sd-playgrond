const DOTS = [
  { color: 'bg-ok', text: 'request' },
  { color: 'bg-warn', text: 'retry' },
  { color: 'bg-fail', text: 'failure' },
]

export function CanvasKey() {
  return (
    <p className="absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-2 max-md:hidden pointer-events-none">
      {DOTS.map(d => (
        <span key={d.text} className="flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-full ${d.color}`} />{d.text}</span>
      ))}
      <span>A thicker line carries more traffic</span>
    </p>
  )
}
