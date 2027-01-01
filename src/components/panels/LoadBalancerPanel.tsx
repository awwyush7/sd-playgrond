import { useGraphStore } from '../../stores/graphStore'
import type { LoadBalancerConfig } from '../../types'
import { Field, NumberInput, Select } from './fields'

export function LoadBalancerPanel({ nodeId }: { nodeId: string }) {
  const node = useGraphStore(s => s.nodes.find(n => n.id === nodeId))
  const edges = useGraphStore(s => s.edges)
  const nodes = useGraphStore(s => s.nodes)
  const updateNodeConfig = useGraphStore(s => s.updateNodeConfig)

  if (!node || node.data.nodeType !== 'load-balancer') return null
  const cfg = node.data.config as LoadBalancerConfig

  const targets = edges
    .filter(e => e.source === nodeId)
    .map(e => nodes.find(n => n.id === e.target))
    .filter(Boolean)

  return (
    <div className="space-y-3">
      <Field label="Algorithm">
        <Select
          value={cfg.algorithm} onChange={algorithm => updateNodeConfig(nodeId, { ...cfg, algorithm })}
          options={[
            { value: 'round-robin', label: 'Round robin' },
            { value: 'least-connections', label: 'Least connections' },
            { value: 'key-hash', label: 'By key (sharding)' },
          ]}
        />
      </Field>
      {cfg.algorithm === 'key-hash' && (
        <Field label="Targets that hold each key">
          <NumberInput defaultValue={cfg.copiesPerKey ?? 1} min={1} max={20} onCommit={v => updateNodeConfig(nodeId, { ...cfg, copiesPerKey: v })} />
        </Field>
      )}

      <p className="text-[13px] leading-relaxed text-ink-2">
        {targets.length === 0
          ? 'Connect it to the nodes that should share the traffic.'
          : `Shares the traffic between ${targets.map(t => t!.data.label).join(', ')}.`}
      </p>
    </div>
  )
}
