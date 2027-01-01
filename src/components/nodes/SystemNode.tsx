import { Handle, Position, type NodeProps } from '@xyflow/react'
import { nodeState } from '../../simulation/nodeState'
import { EMPTY_ERRORS, useGraphStore } from '../../stores/graphStore'
import { useDrillStore } from '../../stores/drillStore'
import { useSimulationStore } from '../../stores/simulationStore'
import type { AppNode } from '../../types'
import { cn } from '../../utils/cn'
import { Lamp } from '../system/Lamp'
import { NodeIcon } from '../system/NodeIcon'
import { describeLoad, describeSettings } from './describeNode'

const MAX_LINES = 3
// Lines enter at the height of the lamp, so nodes in a row are joined by one straight line
const AT_LAMP = { top: 20 }

// Every kind of node looks the same, apart from its icon. Color is left for the state it is in.
export function SystemNode({ id, data, selected }: NodeProps<AppNode>) {
  const problems = useGraphStore(s => s.validationErrorsByNodeId.get(id) ?? EMPTY_ERRORS)
  const inDrill = useDrillStore(s => s.drill !== null)
  const running = useSimulationStore(s => s.status === 'running')
  const metrics = useSimulationStore(s => s.metrics.get(id))
  const inspected = useSimulationStore(s => s.status === 'inspecting' && s.inspectTrace?.[s.inspectStepIndex]?.nodeId === id)

  const blocked = problems.some(p => p.type === 'error')
  const state = running ? nodeState(metrics) : 'idle'
  const settings = describeSettings(data.config)
  const { nodeType } = data

  return (
    <div
      className={cn(
        'relative w-[214px] rounded-[6px] border-[1.5px] bg-plate text-ink select-none transition-colors duration-200',
        state === 'failing' ? 'border-fail' : state === 'strained' ? 'border-warn' : 'border-ink/55',
        selected && 'outline-2 outline-offset-2 outline-ink',
        inspected && 'outline-3 outline-offset-2 outline-ink',
      )}
    >
      {problems.length > 0 && !inDrill && (
        <span
          title={problems.map(p => p.message).join('\n')}
          className={cn('absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full text-[12px] font-bold grid place-items-center text-page', blocked ? 'bg-fail' : 'bg-ink-3')}
        >
          {blocked ? '!' : 'i'}
        </span>
      )}

      <div className="px-3 pt-2.5 pb-2.5">
        <div className="flex items-center gap-2">
          <Lamp state={state} />
          <span className="text-[14px] font-semibold leading-tight truncate flex-1">{data.label}</span>
          <span className="text-ink-3"><NodeIcon type={nodeType} size={15} /></span>
        </div>
        <div className="mt-1.5 text-[12px] leading-[1.4] text-ink-2">
          {settings.slice(0, MAX_LINES).map((line, i) => <p key={i} className="truncate">{line}</p>)}
          {settings.length > MAX_LINES && <p>and {settings.length - MAX_LINES} more</p>}
        </div>
      </div>

      {running && metrics && (
        <div className="px-3 py-2 border-t border-line grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-[12.5px] leading-[1.4] tabular-nums">
          {describeLoad(metrics).map(({ text, alert, long }) => (
            <span key={text} className={cn('whitespace-nowrap', long && 'col-span-2', alert === 'failing' && 'text-fail-ink', alert === 'strained' && 'text-warn-ink')}>{text}</span>
          ))}
        </div>
      )}

      {nodeType !== 'client' && <Handle type="target" position={Position.Left} style={AT_LAMP} />}
      {nodeType !== 'database' && <Handle type="source" position={Position.Right} style={AT_LAMP} />}
    </div>
  )
}
