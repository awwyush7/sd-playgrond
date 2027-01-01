import { nanoid } from 'nanoid'
import { useGraphStore } from '../../stores/graphStore'
import type { ClientConfig, HttpMethod, RouteEntry } from '../../types'
import { AddButton, Entry, Field, FieldSet, NumberInput, Select, TextInput } from './fields'

const METHODS = (['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] as HttpMethod[]).map(m => ({ value: m, label: m }))

export function ClientPanel({ nodeId }: { nodeId: string }) {
  const node = useGraphStore(s => s.nodes.find(n => n.id === nodeId))
  const updateNodeConfig = useGraphStore(s => s.updateNodeConfig)

  // Which item a request asks for only matters to caches with expiring entries and to key-based routing
  const usesKeys = useGraphStore(s => s.nodes.some(({ data: { config } }) =>
    (config.nodeType === 'cache' && Boolean(config.ttlMs)) || (config.nodeType === 'load-balancer' && config.algorithm === 'key-hash')))

  if (!node || node.data.nodeType !== 'client') return null
  const cfg = node.data.config as ClientConfig

  function update(patch: Partial<ClientConfig>) {
    updateNodeConfig(nodeId, { ...cfg, ...patch })
  }

  function updateRoute(routeId: string, patch: Partial<RouteEntry>) {
    update({ routes: cfg.routes.map(r => r.id === routeId ? { ...r, ...patch } : r) })
  }

  function addRoute() {
    update({ routes: [...cfg.routes, { id: nanoid(6), method: 'GET', path: '/api/', rps: 5 }] })
  }

  function removeRoute(routeId: string) {
    if (cfg.routes.length <= 1) return
    update({ routes: cfg.routes.filter(r => r.id !== routeId) })
  }

  const totalRps = cfg.routes.reduce((s, r) => s + (r.rps ?? 0), 0)

  return (
    <FieldSet label="Requests it sends">
      {cfg.routes.map(route => (
        <Entry key={route.id} removeLabel="Remove" onRemove={cfg.routes.length > 1 ? () => removeRoute(route.id) : undefined}>
          <div className="grid grid-cols-[88px_1fr] gap-2">
            <Select label="Method" value={route.method} options={METHODS} onChange={method => updateRoute(route.id, { method })} />
            <TextInput label="Path" defaultValue={route.path} placeholder="/api/" onCommit={v => updateRoute(route.id, { path: v || '/api/' })} />
          </div>
          <Field label="Requests a second">
            <NumberInput defaultValue={route.rps} min={1} max={500} onCommit={v => updateRoute(route.id, { rps: v })} />
          </Field>
          {usesKeys && (
            <>
              <Field label="Different items they ask for">
                <NumberInput defaultValue={route.keys ?? 1} min={1} max={100000} onCommit={v => updateRoute(route.id, { keys: v })} />
              </Field>
              <Field label="% that ask for the same item">
                <NumberInput defaultValue={route.hotKeyPct ?? 0} min={0} max={100} onCommit={v => updateRoute(route.id, { hotKeyPct: v })} />
              </Field>
            </>
          )}
        </Entry>
      ))}
      <AddButton onClick={addRoute} disabled={cfg.routes.length >= 6}>Add another kind of request</AddButton>
      {cfg.routes.length > 1 && <p className="text-[13px] text-ink-2">{totalRps} requests a second in total</p>}
    </FieldSet>
  )
}
