import { useGraphStore } from '../../stores/graphStore'
import type { ServiceConfig } from '../../types'
import { SERVICE_DEFAULTS } from '../../simulation/engine'
import { Field, Group, NumberInput, Select } from './fields'

export function ServicePanel({ nodeId }: { nodeId: string }) {
  const node = useGraphStore(s => s.nodes.find(n => n.id === nodeId))
  const updateNodeConfig = useGraphStore(s => s.updateNodeConfig)
  const dependencies = useGraphStore(s => s.edges.filter(e => e.source === nodeId).length)

  if (!node || node.data.nodeType !== 'service') return null
  const cfg = node.data.config as ServiceConfig

  function update(patch: Partial<ServiceConfig>) {
    updateNodeConfig(nodeId, { ...cfg, ...patch })
  }

  const settings = { ...SERVICE_DEFAULTS, ...cfg }

  return (
    <div className="space-y-3">
      <Field label="Time per request (ms)">
        <NumberInput
          defaultValue={cfg.latencyMs}
          min={1}
          max={5000}
          onCommit={v => update({ latencyMs: v })}
        />
      </Field>

      <Field label="Error rate (%)">
        <NumberInput
          decimals
          defaultValue={cfg.errorRate}
          min={0}
          max={100}
          onCommit={v => update({ errorRate: Math.min(100, Math.max(0, v)) })}
        />
      </Field>

      <Field label="Workers (requests at once)">
        <NumberInput defaultValue={settings.workers} min={1} max={5000} onCommit={v => update({ workers: v })} />
      </Field>
      <Field label="Requests that may wait in line">
        <NumberInput defaultValue={settings.queueLimit} min={0} max={10000} onCommit={v => update({ queueLimit: v })} />
      </Field>

      <Group title={dependencies > 1 ? `Calls to its ${dependencies} dependencies` : 'Calls to its dependency'}>
        {dependencies > 1 && (
          <Field label="Calls them">
            <Select
              value={cfg.callOrder ?? 'sequential'} onChange={v => update({ callOrder: v })}
              options={[{ value: 'sequential', label: 'One after another' }, { value: 'parallel', label: 'All at once' }]}
            />
          </Field>
        )}
        <Field label="Timeout (ms)">
          <NumberInput defaultValue={settings.timeoutMs} min={10} max={60000} onCommit={v => update({ timeoutMs: v })} />
        </Field>
        <Field label="Retries">
          <NumberInput defaultValue={settings.maxRetries} min={0} max={10} onCommit={v => update({ maxRetries: v })} />
        </Field>
        <Field label="Backoff before a retry (ms)">
          <NumberInput defaultValue={settings.backoffMs} min={0} max={10000} onCommit={v => update({ backoffMs: v })} />
        </Field>
        <Field label="Retry budget (% of requests)">
          <NumberInput defaultValue={settings.retryBudgetPct} min={0} max={100} onCommit={v => update({ retryBudgetPct: v })} />
        </Field>
        <Field label="Circuit breaker: open at % failed (0 = off)">
          <NumberInput defaultValue={settings.breakerPct} min={0} max={100} onCommit={v => update({ breakerPct: v })} />
        </Field>
        {settings.breakerPct > 0 && (
          <Field label="Breaker: try again after (ms)">
            <NumberInput defaultValue={settings.breakerCooldownMs} min={100} max={60000} onCommit={v => update({ breakerCooldownMs: v })} />
          </Field>
        )}
        <Field label={dependencies > 1 ? 'When one of them fails' : 'When the call fails'}>
          <Select
            value={cfg.onDependencyFailure ?? 'error'} onChange={v => update({ onDependencyFailure: v })}
            options={[{ value: 'error', label: 'Return an error' }, { value: 'fallback', label: 'Answer without it' }]}
          />
        </Field>
      </Group>
    </div>
  )
}
