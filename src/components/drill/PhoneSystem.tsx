import { useState } from 'react'
import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'
import { cn } from '../../utils/cn'
import { describeLoad, describeSettings } from '../nodes/describeNode'
import { StationBoard } from '../system/StationBoard'
import { boardOf } from '../system/stations'

// The running system of a drill on a small screen. Tapping a part shows its settings and numbers.
export function PhoneSystem() {
  const nodes = useGraphStore(s => s.nodes)
  const edges = useGraphStore(s => s.edges)
  const metrics = useSimulationStore(s => s.metrics)
  const traffic = useSimulationStore(s => s.edgeTraffic)
  const running = useSimulationStore(s => s.status === 'running')
  const [selectedId, select] = useState<string | null>(null)

  if (nodes.length === 0) return null
  const sent = nodes.reduce((sum, { data: { config } }) => sum + (config.nodeType === 'client' ? config.routes.reduce((s, r) => s + r.rps, 0) : 0), 0)
  const node = nodes.find(n => n.id === selectedId)
  const load = selectedId ? metrics.get(selectedId) : undefined

  return (
    <div className="px-3 pt-3 pb-3">
      <StationBoard board={boardOf(nodes, edges, metrics, traffic)} sent={sent} moving={running} selected={selectedId} onSelect={id => select(id === selectedId ? null : id)} />
      <p className="mt-2.5 min-h-[40px] px-1 text-[13px] leading-[1.5] text-ink-2">
        {node
          ? <>
              <span className="text-ink font-semibold">{node.data.label}:</span> {describeSettings(node.data.config).join(', ')}.{' '}
              {load && describeLoad(load).map(({ text, alert }, i) => (
                <span key={text}>{i > 0 && ', '}<span className={cn('tabular-nums', alert === 'failing' && 'text-fail-ink', alert === 'waiting' && 'text-warn-ink')}>{text}</span></span>
              ))}
            </>
          : 'Tap a part of the system for its numbers.'}
      </p>
    </div>
  )
}
