import { useState } from 'react'
import type { HistoryPoint } from '../../types'
import { cn } from '../../utils/cn'

const SECONDS = 60

// One bar per second: as tall as the traffic in it, green for what succeeded and red for what failed
export function TrafficBars({ points, top, label, className, onHover }: {
  points: HistoryPoint[]
  top: number  // requests per second at full height
  label: string
  className?: string
  onHover: (point: HistoryPoint | null) => void
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const point = (index: number | null) => {
    setHovered(index)
    onHover(index === null ? null : points[index] ?? null)
  }
  return (
    <div
      role="img" aria-label={label} className={cn('flex items-end touch-pan-y', className)}
      onPointerMove={e => {
        const box = e.currentTarget.getBoundingClientRect()
        point(Math.min(SECONDS - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * SECONDS))))
      }}
      onPointerLeave={() => point(null)}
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
