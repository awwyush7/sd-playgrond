import shapes from '../../data/templateShapes.json'

const PADDING = 12

// A small drawing of one of the examples, with its nodes where they are on the canvas
export function Schematic({ id, className }: { id: string; className?: string }) {
  const shape = (shapes as Record<string, { nodes: number[][]; edges: number[][] }>)[id]
  if (!shape) return null
  const scale = 1 / 9
  const points = shape.nodes.map(([x, y]) => [x * scale, y * scale])
  const left = Math.min(...points.map(p => p[0])), right = Math.max(...points.map(p => p[0]))
  const top = Math.min(...points.map(p => p[1])), bottom = Math.max(...points.map(p => p[1]))
  const middle = (top + bottom) / 2
  return (
    <svg viewBox={`${left - PADDING} ${middle - 28} ${right - left + 2 * PADDING} 56`} aria-hidden="true" className={className} preserveAspectRatio="xMinYMid meet">
      {shape.edges.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={points[a][0]} y1={points[a][1]} x2={points[b][0]} y2={points[b][1]} className="stroke-ink" strokeWidth={2.5} />
      ))}
      {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5.5} className="fill-plate stroke-ink" strokeWidth={2.5} />)}
    </svg>
  )
}
