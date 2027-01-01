import { useGraphStore } from '../../stores/graphStore'
import { edgeDelay } from '../../simulation/engine'
import { Field, FieldSet, Group, NumberInput, Select } from './fields'

// Settings of each link that leaves this node: its network delay, paid once each way, and for a
// service, whether it can answer without that call.
export function LinksPanel({ nodeId }: { nodeId: string }) {
  const edges = useGraphStore(s => s.edges)
  const nodes = useGraphStore(s => s.nodes)
  const setEdgeDelay = useGraphStore(s => s.setEdgeDelay)
  const updateEdgeData = useGraphStore(s => s.updateEdgeData)
  const isService = nodes.find(n => n.id === nodeId)?.data.nodeType === 'service'
  const links = edges.filter(e => e.source === nodeId)
  if (links.length === 0) return null

  return (
    <Group title={links.length > 1 ? 'Links' : 'Link'}>
      {links.map(link => (
        <FieldSet key={link.id} label={`To ${nodes.find(n => n.id === link.target)?.data.label ?? 'a missing node'}`}>
          <Field label="Network delay, each way (ms)">
            <NumberInput defaultValue={edgeDelay(link)} min={0} max={10_000} onCommit={v => setEdgeDelay(link.id, v)} />
          </Field>
          {isService && (
            <Field label="If this call fails">
              <Select
                value={link.data?.onFailure ?? 'error'}
                onChange={v => updateEdgeData(link.id, { ...link.data, onFailure: v })}
                options={[{ value: 'error', label: 'Use the setting above' }, { value: 'continue', label: 'Answer without it' }]}
              />
            </Field>
          )}
        </FieldSet>
      ))}
    </Group>
  )
}
