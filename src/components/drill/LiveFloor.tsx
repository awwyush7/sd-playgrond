import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'
import { formatPct } from '../../utils/format'
import { trafficOf } from '../../utils/traffic'

const SECONDS = 60
const RECENT_SECONDS = 3
const HEADROOM = 1.6  // normal traffic fills about two thirds of the height

// The last minute of the running system along the bottom of the wall. It answers to every change of a
// setting, so the effect can be seen without looking away from the system.
export function LiveFloor() {
  const history = useSimulationStore(s => s.history)
  const sent = useGraphStore(s => trafficOf(s.nodes))
  const top = Math.max(1, sent * HEADROOM)
  const height = (count: number) => `${Math.min(100, (100 * count) / top)}%`

  const recent = history.slice(-RECENT_SECONDS)
  const ok = recent.reduce((sum, p) => sum + p.succeeded, 0)
  const all = recent.reduce((sum, p) => sum + p.succeeded + p.failed, 0)

  return (
    <div className="absolute inset-x-0 bottom-0 h-[19%] max-h-[160px] pointer-events-none flex flex-col">
      <p className="px-5 pb-2 text-right text-[14px] text-ink-2">
        {all > 0 && <><span className="font-semibold text-ink tabular-nums">{formatPct((100 * ok) / all)}</span> of requests succeed now</>}
      </p>
      <div className="flex-1 min-h-0 flex items-end gap-[3px] px-5 opacity-80" aria-hidden="true">
        {Array.from({ length: SECONDS }, (_, i) => {
          const p = history[i - (SECONDS - history.length)]  // the newest second is always on the right
          return (
            <div key={i} className="flex-1 h-full flex flex-col justify-end overflow-hidden">
              {p && <div className="bg-fail" style={{ height: height(p.failed) }} />}
              {p && <div className="bg-ok" style={{ height: height(p.succeeded) }} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}
