import { cn } from '../../utils/cn'
import { useMediaQuery } from '../../utils/useMediaQuery'
import { Lamp } from './Lamp'
import type { Board } from './stations'

// Heights in pixels. The lines are drawn from lamp to lamp, so they have to be known here.
const SIZES = {
  wide: { name: 34, lamp: 44, text: 52 },
  narrow: { name: 36, lamp: 36, text: 40 },
  stacked: { name: 20, lamp: 28, text: 18 },
}
const GAP = 8

interface Props {
  board: Board
  sent: number       // calls per second that count as a line of normal thickness
  moving: boolean
  selected?: string | null
  onSelect?: (id: string) => void
}

/*
 * A system drawn like on the wall of a control room: a lamp for every part, and lines that are as
 * thick as the traffic in them. It stays readable on a phone, where the canvas would be too small.
 */
export function StationBoard({ board, sent, moving, selected, onSelect }: Props) {
  const wide = useMediaQuery('(min-width: 40rem)')
  const { columns, rows, stations, links } = board
  const size = rows > 1 ? SIZES.stacked : wide ? SIZES.wide : SIZES.narrow
  const rowHeight = size.name + size.lamp + size.text + (rows > 1 ? GAP : 0)
  const normal = wide ? 6 : 5
  const centerOf = (id: string) => {
    const station = stations.find(s => s.id === id)!
    return { x: `${((station.column + 0.5) * 100) / columns}%`, y: station.row * rowHeight + size.name + size.lamp / 2 }
  }

  return (
    <div className="relative" style={{ height: rows * rowHeight - (rows > 1 ? GAP : 0) }}>
      <svg className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        {links.map(link => {
          const from = centerOf(link.from), to = centerOf(link.to)
          const ends = { x1: from.x, y1: from.y, x2: to.x, y2: to.y }
          const width = Math.min(size.lamp - 8, Math.max(3, (normal * link.perSecond) / sent))
          return (
            <g key={link.id}>
              <line {...ends} strokeWidth={width} className={cn('transition-[stroke-width,stroke] duration-200', link.failing ? 'stroke-fail' : 'stroke-ink')} />
              {moving && link.perSecond > 0 && (
                <line {...ends} strokeWidth={Math.min(2.5, width * 0.4)} strokeLinecap="round" strokeDasharray="1 23" className="stroke-panel animate-[flow_0.6s_linear_infinite] motion-reduce:hidden" />
              )}
            </g>
          )
        })}
      </svg>
      <ul>
        {stations.map(s => {
          const content = (
            <>
              <span className={cn('flex items-end justify-center font-semibold leading-tight', rows > 1 ? 'text-[13px] pb-0.5' : wide ? 'text-[17px] pb-3' : 'text-[13px] pb-1.5')} style={{ height: size.name }}><span className="bg-panel rounded-[3px] px-1">{s.name}</span></span>
              <span className="grid place-items-center" style={{ height: size.lamp }}><Lamp state={s.state} size={size.lamp} /></span>
              {rows > 1 ? (
                <span className={cn('inline-block bg-panel rounded-[3px] font-mono text-[11px] sm:text-[12px] leading-[18px] tabular-nums whitespace-nowrap', s.state === 'strained' && 'text-warn-ink', s.state === 'failing' && 'text-fail-ink')}>
                  {s.state === 'strained' || s.state === 'failing' ? s.note : s.rate}
                </span>
              ) : (
                <>
                  <span className="block pt-2 font-mono text-[12px] sm:text-[15px] tabular-nums">{s.rate}</span>
                  <span className="block font-mono text-[11px] sm:text-[13px] text-ink-2 tabular-nums whitespace-nowrap">{s.note}</span>
                </>
              )}
            </>
          )
          return (
            <li key={s.id} className="absolute text-center" style={{ left: `${(s.column * 100) / columns}%`, width: `${100 / columns}%`, top: s.row * rowHeight }}>
              {onSelect
                ? <button onClick={() => onSelect(s.id)} aria-pressed={selected === s.id} className={cn('w-full rounded-[6px]', selected === s.id && 'underline underline-offset-4 decoration-2')}>{content}</button>
                : content}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
