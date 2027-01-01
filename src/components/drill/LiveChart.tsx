import { useState } from 'react'
import { cn } from '../../utils/cn'

export interface ChartPoint { second: number; value: number | null }

interface Props {
  title: string
  points: ChartPoint[]
  goal: number
  goalLabel: string
  note?: string
  missed: (value: number) => boolean
  max: number
  format: (value: number) => string
}

const SECONDS = 60

export function LiveChart({ title, points, goal, goalLabel, note, missed, max, format }: Props) {
  const [hovered, setHovered] = useState<number | null>(null)
  const index = hovered !== null && hovered < points.length ? hovered : points.length - 1
  const shown = points[index]
  const reading = shown?.value == null ? 'no answers' : format(shown.value)
  const height = (value: number) => `${Math.max(2, (100 * Math.min(value, max)) / max)}%`

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between text-[14px] mb-1.5">
        <span className="text-ink-2">{title}</span>
        <span className="font-semibold tabular-nums">
          {reading}{hovered !== null && shown && <span className="font-normal text-ink-2"> in second {shown.second}</span>}
        </span>
      </figcaption>
      <div
        role="img" aria-label={`${title}: ${reading}. Goal: ${goalLabel}.`} className="relative flex items-end gap-px h-16 touch-pan-y"
        onPointerMove={e => {
          const box = e.currentTarget.getBoundingClientRect()
          setHovered(Math.max(0, Math.min(SECONDS - 1, Math.floor(((e.clientX - box.left) / box.width) * SECONDS))))
        }}
        onPointerLeave={() => setHovered(null)}
      >
        {Array.from({ length: SECONDS }, (_, i) => {
          const value = points[i]?.value
          return (
            <span
              key={i} style={{ height: value == null ? '1px' : height(value) }}
              className={cn('flex-1', value == null ? 'bg-line-strong' : missed(value) ? 'bg-fail' : 'bg-ok', hovered !== null && hovered !== i && 'opacity-50')}
            />
          )
        })}
        <span className="absolute inset-x-0 border-t-2 border-dashed border-ink pointer-events-none" style={{ bottom: height(goal) }} />
      </div>
      <p className="text-[13px] text-ink-2 mt-1.5">Goal: {goalLabel}{note && `. ${note}`}</p>
    </figure>
  )
}
