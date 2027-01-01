import { useState } from 'react'
import type { Drill } from '../../drills/types'
import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'
import { cn } from '../../utils/cn'
import { trafficOf } from '../../utils/traffic'
import { describeLoad, describeSettings } from '../nodes/describeNode'
import { TileWall } from '../system/TileWall'
import { StationBoard } from '../system/StationBoard'
import { boardOf } from '../system/stations'
import { useMediaQuery } from '../../utils/useMediaQuery'
import { LiveFloor } from './LiveFloor'

// The running system of a drill, for windows that are too small for the canvas. Selecting a part shows
// its settings and numbers.
export function DrillBoard({ drill }: { drill: Drill }) {
  const nodes = useGraphStore(s => s.nodes)
  const edges = useGraphStore(s => s.edges)
  const metrics = useSimulationStore(s => s.metrics)
  const traffic = useSimulationStore(s => s.edgeTraffic)
  const running = useSimulationStore(s => s.status === 'running')
  const roomForFloor = useMediaQuery('(min-width: 48rem) and (min-height: 40rem)')
  const [selectedId, select] = useState<string | null>(null)

  if (nodes.length === 0) return null
  const node = nodes.find(n => n.id === selectedId)
  // Nodes may have been dragged on the canvas before the window got smaller
  const placed = nodes.map(n => ({ ...n, position: drill.graph.nodes.find(d => d.id === n.id)?.position ?? n.position }))
  const load = selectedId ? metrics.get(selectedId) : undefined

  return (
    <div className="relative px-2 py-3 md:px-6 md:min-h-full md:pb-[20dvh] md:flex md:flex-col md:justify-center">
      <TileWall />
      {roomForFloor && <LiveFloor />}
      <StationBoard board={boardOf(placed, edges, metrics, traffic)} sent={trafficOf(nodes)} moving={running} selected={selectedId} onSelect={id => select(id === selectedId ? null : id)} />
      <p className="relative mt-2.5 md:mt-8 min-h-[40px] px-1 text-[13px] md:text-[15px] leading-[1.5] text-ink-2">
        {node
          ? <>
              <span className="text-ink font-semibold">{node.data.label}:</span> {describeSettings(node.data.config).join(', ')}.{' '}
              {load && describeLoad(load).map(({ text, alert }, i) => (
                <span key={text}>{i > 0 && ', '}<span className={cn('tabular-nums', alert === 'failing' && 'text-fail-ink', alert === 'strained' && 'text-warn-ink')}>{text}</span></span>
              ))}
            </>
          : 'Select a part of the system for its numbers.'}
      </p>
    </div>
  )
}
