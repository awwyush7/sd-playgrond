import { useGraphStore } from '../../stores/graphStore'
import type { GatewayConfig, RoutingRule, HttpMethod } from '../../types'
import { AddButton, Entry, Field, FieldSet, Select, TextInput } from './fields'
import { nanoid } from 'nanoid'

const METHODS = (['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] as HttpMethod[]).map(m => ({ value: m, label: m }))

export function GatewayPanel({ nodeId }: { nodeId: string }) {
  const node = useGraphStore(s => s.nodes.find(n => n.id === nodeId))
  const allNodes = useGraphStore(s => s.nodes)
  const edges = useGraphStore(s => s.edges)
  const updateNodeConfig = useGraphStore(s => s.updateNodeConfig)

  if (!node || node.data.nodeType !== 'gateway') return null
  const cfg = node.data.config as GatewayConfig

  // Only show nodes that are reachable via outgoing edges
  const outgoingTargetIds = edges.filter(e => e.source === nodeId).map(e => e.target)
  const availableTargets = allNodes.filter(n => outgoingTargetIds.includes(n.id))

  function updateRules(rules: RoutingRule[]) {
    updateNodeConfig(nodeId, { ...cfg, rules })
  }

  function addRule() {
    const newRule: RoutingRule = {
      id: nanoid(6),
      method: 'GET',
      pathPrefix: '/',
      targetNodeId: availableTargets[0]?.id ?? '',
    }
    updateRules([...cfg.rules, newRule])
  }

  function updateRule(ruleId: string, patch: Partial<RoutingRule>) {
    updateRules(cfg.rules.map(r => r.id === ruleId ? { ...r, ...patch } : r))
  }

  function removeRule(ruleId: string) {
    updateRules(cfg.rules.filter(r => r.id !== ruleId))
  }

  return (
    <FieldSet label="Rules">
      {availableTargets.length === 0
        ? <p className="text-[13px] leading-relaxed text-warn-ink">First connect the gateway to another node. Drag from the dot on its right side.</p>
        : cfg.rules.length === 0 && <p className="text-[13px] leading-relaxed text-fail-ink">Without a rule, every request is dropped.</p>}

      {cfg.rules.map(rule => {
        const connected = outgoingTargetIds.includes(rule.targetNodeId)
        return (
          <Entry key={rule.id} broken={!connected} removeLabel="Remove" onRemove={() => removeRule(rule.id)}>
            <div className="grid grid-cols-[88px_1fr] gap-2">
              <Select label="Method" value={rule.method} options={METHODS} onChange={method => updateRule(rule.id, { method })} />
              <TextInput label="Path starts with" defaultValue={rule.pathPrefix} placeholder="/api" onCommit={v => updateRule(rule.id, { pathPrefix: v })} />
            </div>
            <Field label="Send them to">
              <Select
                value={rule.targetNodeId} onChange={targetNodeId => updateRule(rule.id, { targetNodeId })}
                options={[
                  ...availableTargets.map(t => ({ value: t.id, label: t.data.label })),
                  ...(connected ? [] : [{ value: rule.targetNodeId, label: 'Not connected any more' }]),
                ]}
              />
            </Field>
          </Entry>
        )
      })}
      <AddButton onClick={addRule} disabled={availableTargets.length === 0}>Add a rule</AddButton>
      {cfg.rules.length > 1 && <p className="text-[13px] leading-relaxed text-ink-2">The first rule that matches is used.</p>}
    </FieldSet>
  )
}
