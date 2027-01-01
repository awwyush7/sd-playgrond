import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'
import type { NodeType } from '../../types'

const NODE_COLOR: Record<NodeType, string> = {
  client:          '#3B82F6',
  gateway:         '#8B5CF6',
  'load-balancer': '#F97316',
  service:         '#22C55E',
  cache:           '#EF4444',
  database:        '#F59E0B',
}

export function MetricsBar() {
  const nodes          = useGraphStore(s => s.nodes)
  const metrics        = useSimulationStore(s => s.metrics)
  const status         = useSimulationStore(s => s.status)
  const succeededCount = useSimulationStore(s => s.succeededCount)
  const failedCount   = useSimulationStore(s => s.failedCount)

  if (status === 'idle') return null

  // The bottleneck is the full node with the longest line in front of it
  let bottleneckId: string | null = null
  let longestQueue = 0
  for (const node of nodes) {
    const m = metrics.get(node.id)
    if (m && m.busy >= m.capacity && m.queueDepth > longestQueue) {
      longestQueue = m.queueDepth
      bottleneckId = node.id
    }
  }

  return (
    <div className="flex items-stretch border-t border-white/10 flex-shrink-0 h-[76px] bg-[#0e0f12]">
      <div className="flex flex-1 min-w-0 overflow-x-auto">
      {nodes.map(node => {
        const m     = metrics.get(node.id)
        const color = NODE_COLOR[node.data.nodeType]
        const isBottleneck = node.id === bottleneckId
        const rps   = m?.throughput ?? 0
        const err   = m?.errorRate ?? 0
        const p99   = m?.p99Latency ?? 0
        const q     = m?.queueDepth ?? 0

        return (
          <div
            key={node.id}
            className="flex flex-col justify-center px-3 min-w-[110px] border-r border-white/[0.04] hover:bg-white/[0.02] transition-colors relative flex-shrink-0"
            title={isBottleneck ? `Bottleneck: this node is full and requests are waiting for it` : undefined}
          >
            {/* Top accent bar — orange for bottleneck */}
            <div
              className="absolute top-0 left-0 right-0 h-[2px] transition-colors"
              style={{ background: isBottleneck ? '#F97316' : color }}
            />
            {isBottleneck && (
              <div className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-orange-400" title="Bottleneck" />
            )}
            <p className="text-[12px] font-semibold text-white/65 truncate mb-1">{node.data.label}</p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
              <Stat label="RPS" value={rps} />
              <Stat label="ERR" value={`${err.toFixed(0)}%`} isError={err > 0} />
              <Stat label="P99" value={`${p99}ms`} />
              <Stat label="Q"   value={q} isWarn={q > 5} />
            </div>
          </div>
        )
      })}

      </div>

      {/* Totals stay in view while the nodes scroll */}
      <div className="flex items-center gap-5 px-5 border-l border-white/[0.06] flex-shrink-0">
        <GlobalCounter label="Succeeded" value={succeededCount} color="#22C55E" symbol="✓" />
        <div className="w-px h-7 bg-white/[0.06]" />
        <GlobalCounter label="Failed" value={failedCount}   color="#F97316" symbol="✕" />
      </div>
    </div>
  )
}

const STAT_TIPS: Record<string, string> = {
  RPS: 'Requests finished by this node per second',
  ERR: 'Percentage of requests that resulted in an error',
  P99: '99 of 100 requests finish within this time. It includes waiting in line and waiting for dependencies',
  Q:   'Requests waiting in line for a free worker or connection',
}

function Stat({
  label, value, isError, isWarn,
}: { label: string; value: string | number; isError?: boolean; isWarn?: boolean }) {
  return (
    <div className="flex items-baseline gap-1 group relative cursor-default">
      <span className="text-[12px] text-white/55 font-mono uppercase underline decoration-dotted decoration-white/15 group-hover:text-white/45 transition-colors">{label}</span>
      <span className={`text-[12px] font-mono font-medium ${isError ? 'text-red-400' : isWarn ? 'text-orange-400' : 'text-white/55'}`}>
        {value}
      </span>
      {STAT_TIPS[label] && (
        <div className="absolute bottom-full left-0 mb-1.5 w-48 bg-[#1a1a2e] border border-white/10 rounded-lg px-2.5 py-2 text-[12px] text-white/55 leading-relaxed shadow-xl z-50 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150">
          <span className="font-mono font-bold text-white/55 uppercase tracking-wider text-[12px]">{label}</span>
          <br />
          {STAT_TIPS[label]}
        </div>
      )}
    </div>
  )
}

function GlobalCounter({ label, value, color, symbol }: {
  label: string; value: number; color: string; symbol: string
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-[56px]">
      <div className="flex items-center gap-1.5">
        <span className="text-[12px] font-bold" style={{ color }}>{symbol}</span>
        <span className="text-[20px] font-bold font-mono tabular-nums leading-none" style={{ color }}>
          {value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value}
        </span>
      </div>
      <span className="text-[12px] text-white/55 font-mono uppercase tracking-wide">{label}</span>
    </div>
  )
}
