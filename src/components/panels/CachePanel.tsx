import { useGraphStore } from '../../stores/graphStore'
import type { CacheConfig } from '../../types'
import { Field, NumberInput, Select } from './ClientPanel'

export function CachePanel({ nodeId }: { nodeId: string }) {
  const node = useGraphStore(s => s.nodes.find(n => n.id === nodeId))
  const updateNodeConfig = useGraphStore(s => s.updateNodeConfig)

  if (!node || node.data.nodeType !== 'cache') return null
  const cfg = node.data.config as CacheConfig

  function update(patch: Partial<CacheConfig>) {
    updateNodeConfig(nodeId, { ...cfg, ...patch })
  }

  return (
    <div className="space-y-3">
      <Field label="How it works">
        <Select
          value={cfg.ttlMs ? 'ttl' : 'rate'} onChange={v => update({ ttlMs: v === 'ttl' ? 10_000 : undefined })}
          options={[{ value: 'rate', label: 'Fixed hit rate' }, { value: 'ttl', label: 'Entries that expire' }]}
        />
      </Field>

      {cfg.ttlMs ? (
        <>
          <Field label="Keep an entry for (ms)">
            <NumberInput defaultValue={cfg.ttlMs} min={100} max={600000} onCommit={v => update({ ttlMs: v })} />
          </Field>
          <Field label="When many requests miss at once">
            <Select
              value={cfg.coalesce ?? 'off'} onChange={v => update({ coalesce: v })}
              options={[{ value: 'off', label: 'Send all of them on' }, { value: 'on', label: 'Send one, the others wait' }]}
            />
          </Field>
          <p className="text-[12px] text-white/55 leading-relaxed">How many different items are requested is a setting of the client.</p>
        </>
      ) : (
        <Field label="Hit rate (%)">
          <NumberInput decimals defaultValue={cfg.hitRate} min={0} max={100} onCommit={v => update({ hitRate: v })} />
        </Field>
      )}

      <Field label="Time for a hit (ms)">
        <NumberInput defaultValue={cfg.hitLatencyMs} min={1} max={1000} onCommit={v => update({ hitLatencyMs: v })} />
      </Field>
      <Field label="Time for a miss (ms)">
        <NumberInput defaultValue={cfg.missLatencyMs} min={1} max={1000} onCommit={v => update({ missLatencyMs: v })} />
      </Field>
    </div>
  )
}
