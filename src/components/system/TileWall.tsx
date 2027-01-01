import { useId } from 'react'

const TILE = 52
const BLOCK = 7  // tiles per side before the pattern repeats

// Panels are repaired one tile at a time, so a few tiles never match the rest: [column, row, shade]
const ODD_TILES: Array<[number, number, 'dark' | 'light']> = [
  [1, 0, 'light'], [4, 1, 'dark'], [6, 2, 'light'], [2, 3, 'dark'], [5, 4, 'light'], [0, 5, 'dark'], [3, 6, 'light'], [6, 6, 'dark'],
]

const size = TILE * BLOCK
const seams = (offset: number) =>
  Array.from({ length: BLOCK }, (_, i) => `M${i * TILE + offset},0V${size}M0,${i * TILE + offset}H${size}`).join('')

// The wall that systems are mounted on. Control room panels are built from small square tiles.
export function TileWall({ x = 0, y = 0, zoom = 1 }: { x?: number; y?: number; zoom?: number }) {
  const id = useId()
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={`translate(${x} ${y}) scale(${zoom})`}>
        {ODD_TILES.map(([column, row, shade]) => (
          <rect key={`${column}-${row}`} x={column * TILE} y={row * TILE} width={TILE} height={TILE} className={shade === 'dark' ? 'fill-tile-dark' : 'fill-tile-light'} />
        ))}
        <path d={seams(0.5)} className="stroke-seam" />
        <path d={seams(1.5)} className="stroke-seam-light" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
