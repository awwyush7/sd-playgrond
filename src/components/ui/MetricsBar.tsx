import { useState } from 'react'
import { useSimulationStore } from '../../stores/simulationStore'
import { formatMs, formatPct } from '../../utils/format'
import { TrafficBars } from '../system/TrafficBars'

const RECENT_SECONDS = 5

// What the clients of the whole system see. What each node does is written on the node.
export function MetricsBar() {
  const history = useSimulationStore(s => s.history)
  const succeeded = useSimulationStore(s => s.succeededCount)
  const failed = useSimulationStore(s => s.failedCount)
  const [hovered, setHovered] = useState<number | null>(null)
  const shown = hovered === null ? undefined : history[hovered]

  const recent = shown ? [shown] : history.slice(-RECENT_SECONDS)
  const ok = recent.reduce((sum, p) => sum + p.succeeded, 0)
  const all = recent.reduce((sum, p) => sum + p.succeeded + p.failed, 0)
  const waits = recent.flatMap(p => (p.p99Latency === null ? [] : [p.p99Latency]))
  const period = shown ? `in second ${shown.second}` : `in the last ${RECENT_SECONDS}s`
  const top = Math.max(10, ...history.map(p => p.succeeded + p.failed))

  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-2 border-t border-line bg-page px-5 py-3.5 flex-shrink-0">
      <Number value={all > 0 ? formatPct((100 * ok) / all) : 'No answers yet'} label={`succeeded ${period}`} />
      <Number value={waits.length > 0 ? formatMs(Math.max(...waits)) : '–'} label={`p99 ${period}`} />
      <TrafficBars points={history} top={top} hovered={hovered} onHover={setHovered} className="flex-1 min-w-[220px] h-12 gap-px sm:gap-[2px]" label="Requests per second over the last minute, succeeded and failed" />
      <p className="text-[14px] leading-snug text-ink-2 tabular-nums max-sm:hidden">{succeeded.toLocaleString()} succeeded<br />{failed.toLocaleString()} failed</p>
    </div>
  )
}

function Number({ value, label }: { value: string; label: string }) {
  return (
    <p className="min-w-[150px]">
      <span className="block text-[22px] leading-none font-semibold tabular-nums">{value}</span>
      <span className="block text-[14px] text-ink-2 mt-1.5">{label}</span>
    </p>
  )
}
