import { Handle, Position } from '@xyflow/react'
import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'
import type { NodeStatus, NodeMetrics, ValidationError } from '../../types'
import { useSimulationStore } from '../../stores/simulationStore'
import { useDrillStore } from '../../stores/drillStore'

interface BaseNodeProps {
  id: string
  selected: boolean
  accentColor: string
  icon: ReactNode
  label: string
  status: NodeStatus
  validationErrors: ValidationError[]
  children?: ReactNode
  hasTarget?: boolean
  hasSource?: boolean
  showBothHandles?: boolean
}

const statusColors: Record<NodeStatus, string> = {
  idle: 'bg-white/20',
  active: 'bg-emerald-400',
  error: 'bg-red-400',
  saturated: 'bg-orange-400',
}

export function BaseNode({
  id,
  selected,
  accentColor,
  icon,
  label,
  status,
  validationErrors,
  children,
  hasTarget = true,
  hasSource = true,
  showBothHandles = false,
}: BaseNodeProps) {
  const inDrill = useDrillStore(s => s.drill !== null)
  const simStatus = useSimulationStore(s => s.status)
  const metrics = useSimulationStore(s => s.metrics.get(id))
  const liveStatus = simStatus === 'running' && metrics ? statusFrom(metrics) : status
  const inspectTrace = useSimulationStore(s => s.inspectTrace)
  const inspectIdx = useSimulationStore(s => s.inspectStepIndex)

  const isInspectHighlighted =
    simStatus === 'inspecting' &&
    inspectTrace &&
    inspectTrace[inspectIdx]?.nodeId === id

  const hasError = validationErrors.some(e => e.type === 'error')
  const hasWarning = !hasError && validationErrors.some(e => e.type === 'warning')

  return (
    <div
      className={cn(
        'relative min-w-[140px] rounded-xl border transition-all duration-200 cursor-pointer select-none',
        'bg-[#17181c] border-white/15',
        selected && 'ring-2 ring-white/30',
        isInspectHighlighted && 'ring-2 ring-violet-400 shadow-[0_0_16px_rgba(139,92,246,0.4)]',
        hasError && 'border-red-500/50',
        liveStatus === 'saturated' && 'border-orange-400/60',
        liveStatus === 'error' && 'border-red-400/60',
      )}
      style={{
        // @ts-expect-error CSS custom property
        '--pulse-color': `${accentColor}66`,
      }}
    >
      {/* Accent top border */}
      <div
        className="absolute inset-x-0 top-0 h-[2px] rounded-t-xl"
        style={{ background: accentColor }}
      />

      {/* Validation badge */}
      {(hasError || (hasWarning && !inDrill)) && (
        <div
          className={cn(
            'absolute -top-2 -right-2 w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center z-10',
            hasError ? 'bg-red-500 text-white' : 'bg-yellow-400 text-black'
          )}
        >
          {hasError ? '!' : '?'}
        </div>
      )}

      <div className="p-3">
        {/* Header */}
        <div className="flex items-center gap-2 mb-1">
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center text-white flex-shrink-0"
            style={{ background: `${accentColor}33` }}
          >
            <span style={{ color: accentColor }}>{icon}</span>
          </div>
          <span className="text-[11px] font-semibold text-white/80 truncate max-w-[120px]">
            {label}
          </span>
          {/* Status dot */}
          <div
            className={cn(
              'w-2 h-2 rounded-full ml-auto flex-shrink-0 transition-colors',
              statusColors[liveStatus]
            )}
          />
        </div>

        {/* Node-specific content */}
        {children}

        {/* Metrics overlay (during simulation) */}
        {simStatus !== 'idle' && simStatus !== 'inspecting' && metrics && (
          <div className="mt-2 pt-2 border-t border-white/10 grid grid-cols-2 gap-x-2 gap-y-0.5">
            <MetricItem label="RPS" value={metrics.throughput} />
            <MetricItem label="ERR" value={`${metrics.errorRate.toFixed(0)}%`} />
            <MetricItem label="P99" value={`${metrics.p99Latency}ms`} />
            {metrics.capacity > 0 && <MetricItem label="WAIT" value={metrics.queueDepth} />}
            {metrics.capacity > 0 && <MetricItem label="BUSY" value={`${metrics.busy}/${metrics.capacity}`} />}
            {metrics.hitRate !== undefined && <MetricItem label="HIT" value={`${Math.floor(metrics.hitRate)}%`} />}
            {metrics.breaker && <div className="col-span-2"><MetricItem label="BREAKER" value={metrics.breaker} /></div>}
          </div>
        )}
      </div>

      {/* Handles */}
      {(hasTarget || showBothHandles) && (
        <Handle
          type="target"
          position={Position.Left}
          className="!w-2.5 !h-2.5 !border-2 !border-white/30 !bg-[#1a1a24] hover:!border-white/70 transition-colors"
        />
      )}
      {(hasSource || showBothHandles) && (
        <Handle
          type="source"
          position={Position.Right}
          className="!w-2.5 !h-2.5 !border-2 !border-white/30 !bg-[#1a1a24] hover:!border-white/70 transition-colors"
        />
      )}
    </div>
  )
}

function statusFrom(metrics: NodeMetrics): NodeStatus {
  if (metrics.queueDepth > 0 && metrics.busy >= metrics.capacity) return 'saturated'
  if (metrics.errorRate > 5) return 'error'
  return metrics.throughput > 0 ? 'active' : 'idle'
}

function MetricItem({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex gap-1 items-baseline">
      <span className="text-[10px] text-white/55 font-mono uppercase">{label}</span>
      <span className="text-[10px] text-white/70 font-mono">{value}</span>
    </div>
  )
}
