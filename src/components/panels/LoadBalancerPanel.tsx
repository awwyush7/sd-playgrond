import { useGraphStore } from '../../stores/graphStore'
import type { LoadBalancerConfig } from '../../types'
import { Field, FieldSet, NumberInput, Select } from './ClientPanel'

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

      <FieldSet label={`Targets (${targets.length})`}>
        {targets.length === 0 ? (
          <p className="text-[12px] text-white/55">
            Connect it to the nodes that should share the traffic
          </p>
        ) : (
          <div className="space-y-1">
            {targets.map(t => t && (
              <div key={t.id} className="flex items-center gap-2 px-2 py-1 rounded bg-white/[0.03] border border-white/10">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/60" />
                <span className="text-[12px] text-white/60 font-mono">{t.data.label}</span>
              </div>
            ))}
          </div>
        )}
      </FieldSet>
    </div>
  )
}
