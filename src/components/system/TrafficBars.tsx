import type { HistoryPoint } from '../../types'
import { cn } from '../../utils/cn'

const SECONDS = 60

// One bar per second: as tall as the traffic in it, green for what succeeded and red for what failed.
// The hovered bar is an index and not a copy of its numbers, because the bars move on while it runs.
export function TrafficBars({ points, top, label, className, hovered, onHover }: {
  points: HistoryPoint[]
  top: number  // requests per second at full height
  label: string
  className?: string
  hovered: number | null
  onHover: (index: number | null) => void
}) {
  return (
    <div
      role="img" aria-label={label} className={cn('flex items-end touch-pan-y', className)}
      onPointerMove={e => {
        const box = e.currentTarget.getBoundingClientRect()
        onHover(Math.min(SECONDS - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * SECONDS))))
      }}
      onPointerLeave={() => onHover(null)}
    >
      {Array.from({ length: SECONDS }, (_, i) => {
        const p = points[i]
        return (
          <div key={i} className={cn('flex-1 h-full flex flex-col justify-end border-b border-line-strong', hovered !== null && hovered !== i && 'opacity-50')}>
            {p && <div className="bg-fail" style={{ height: `${Math.min(100, (100 * p.failed) / top)}%` }} />}
            {p && <div className="bg-ok" style={{ height: `${Math.min(100, (100 * p.succeeded) / top)}%` }} />}
          </div>
        )
      })}
    </div>
  )
}
