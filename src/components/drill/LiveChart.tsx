import { useState } from 'react'

export interface ChartPoint { second: number; value: number | null }

interface Props {
  title: string
  points: ChartPoint[]
  goal: number
  goalLabel: string
  max: number
  format: (value: number) => string
}

const WIDTH = 300
const HEIGHT = 56

export function LiveChart({ title, points, goal, goalLabel, max, format }: Props) {
  const [hovered, setHovered] = useState<number | null>(null)

  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * WIDTH : 0)
  const y = (value: number) => HEIGHT - 2 - (Math.min(value, max) / max) * (HEIGHT - 4)

  // A second with no value breaks the line instead of being drawn as zero
  let path = ''
  let drawing = false
  points.forEach((p, i) => {
    if (p.value === null) { drawing = false; return }
    path += `${drawing ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`
    drawing = true
  })

  const index = hovered !== null && hovered < points.length ? hovered : points.length - 1
  const shown = points[index]
  const reading = shown?.value == null ? 'no data' : format(shown.value)

  return (
    <figure className="m-0">
      <figcaption className="flex items-baseline justify-between text-[12px] mb-1">
        <span className="text-white/60">{title}</span>
        <span className="text-white/90 tabular-nums">
          {reading}
          {hovered !== null && shown && <span className="text-white/50"> at {shown.second}s</span>}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="block w-full h-14 bg-white/[0.03] touch-none"
        role="img"
        aria-label={`${title}: ${reading}. Goal: ${goalLabel}.`}
        onPointerMove={e => {
          const box = e.currentTarget.getBoundingClientRect()
          const i = Math.round(((e.clientX - box.left) / box.width) * (points.length - 1))
          setHovered(Math.max(0, Math.min(points.length - 1, i)))
        }}
        onPointerLeave={() => setHovered(null)}
      >
        <line x1={0} x2={WIDTH} y1={y(goal)} y2={y(goal)} stroke="rgba(255,255,255,0.4)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="#3987e5" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {hovered !== null && (
          <line x1={x(index)} x2={x(index)} y1={0} y2={HEIGHT} stroke="rgba(255,255,255,0.5)" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <p className="text-[11px] text-white/50 mt-1">Dashed line: {goalLabel}</p>
    </figure>
  )
}
