import { useState } from 'react'
import { useGraphStore, EMPTY_ERRORS } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'
import { ClientPanel } from '../panels/ClientPanel'
import { GatewayPanel } from '../panels/GatewayPanel'
import { LoadBalancerPanel } from '../panels/LoadBalancerPanel'
import { ServicePanel } from '../panels/ServicePanel'
import { CachePanel } from '../panels/CachePanel'
import { DatabasePanel } from '../panels/DatabasePanel'
import { LinksPanel } from '../panels/LinksPanel'
import { NodeIcon } from '../system/NodeIcon'
import { LearnPanel } from './LearnPanel'

type Tab = 'config' | 'learn'

export function ConfigPanel() {
  const [tab, setTab] = useState<Tab>('config')

  const selectedId       = useGraphStore(s => s.selectedNodeId)
  const node             = useGraphStore(s => s.nodes.find(n => n.id === selectedId))
  const validationErrors = useGraphStore(s =>
    s.validationErrorsByNodeId.get(selectedId ?? '__none__') ?? EMPTY_ERRORS
  )
  const removeNode       = useGraphStore(s => s.removeNode)
  const updateNodeLabel  = useGraphStore(s => s.updateNodeLabel)
  const simStatus        = useSimulationStore(s => s.status)
  const isActive         = simStatus !== 'idle'

  if (!node) {
    return (
      <p className="p-4 text-[14px] text-ink-2 leading-relaxed">
        Select a node to change its settings, or to read about what it does.
      </p>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-4 pt-3.5 flex-shrink-0">
        <div className="flex items-center gap-2 text-ink-2">
          <NodeIcon type={node.data.nodeType} />
          <input
            key={node.id + node.data.label}
            aria-label="Name"
            defaultValue={node.data.label}
            onBlur={e => updateNodeLabel(node.id, e.target.value.trim() || node.data.label)}
            onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
            className="flex-1 min-w-0 bg-transparent text-[16px] font-semibold text-ink rounded-[4px] px-1 -ml-1 h-7 hover:bg-hover"
          />
          {!isActive && <button onClick={() => removeNode(node.id)} className="text-[13px] hover:text-ink">Delete</button>}
        </div>
        <div role="tablist" className="flex gap-5 mt-2 border-b border-line -mx-4 px-4">
          <TabBtn active={tab === 'config'} onClick={() => setTab('config')}>Settings</TabBtn>
          <TabBtn active={tab === 'learn'} onClick={() => setTab('learn')}>Learn</TabBtn>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {tab === 'learn' ? <LearnPanel nodeType={node.data.nodeType} /> : simStatus === 'inspecting' ? (
          <p className="text-[14px] text-ink-2">Stop inspecting to change the settings.</p>
        ) : (
          <>
            {node.data.nodeType === 'client'        && <ClientPanel       nodeId={node.id} />}
            {node.data.nodeType === 'gateway'       && <GatewayPanel      nodeId={node.id} />}
            {node.data.nodeType === 'load-balancer' && <LoadBalancerPanel nodeId={node.id} />}
            {node.data.nodeType === 'service'       && <ServicePanel      nodeId={node.id} />}
            {node.data.nodeType === 'cache'         && <CachePanel        nodeId={node.id} />}
            {node.data.nodeType === 'database'      && <DatabasePanel     nodeId={node.id} />}
            <div className="mt-4"><LinksPanel nodeId={node.id} /></div>
          </>
        )}
      </div>

      {validationErrors.length > 0 && (
        <ul className="border-t border-line px-4 py-3 space-y-2 flex-shrink-0 max-h-[30%] overflow-y-auto">
          {validationErrors.map(err => (
            <li key={err.id} className={`text-[13px] leading-snug ${err.type === 'error' ? 'text-fail-ink' : 'text-ink-2'}`}>{err.message}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      role="tab" aria-selected={active} onClick={onClick}
      className={`py-2 -mb-px text-[14px] border-b-2 ${active ? 'border-ink font-semibold' : 'border-transparent text-ink-2 hover:text-ink'}`}
    >
      {children}
    </button>
  )
}
