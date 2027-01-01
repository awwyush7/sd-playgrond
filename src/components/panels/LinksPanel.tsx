import { useGraphStore } from '../../stores/graphStore'
import { edgeDelay } from '../../simulation/engine'
import { Field, Group, NumberInput } from './fields'

// The network delay of each link that leaves this node. It is paid once each way.
export function LinksPanel({ nodeId }: { nodeId: string }) {
  const edges = useGraphStore(s => s.edges)
  const nodes = useGraphStore(s => s.nodes)
  const setEdgeDelay = useGraphStore(s => s.setEdgeDelay)
  const links = edges.filter(e => e.source === nodeId)
  if (links.length === 0) return null

  return (
    <Group title="Network delay, each way">
      {links.map(link => (
        <Field key={link.id} label={`To ${nodes.find(n => n.id === link.target)?.data.label ?? 'a missing node'} (ms)`}>
          <NumberInput defaultValue={edgeDelay(link)} min={0} max={10_000} onCommit={v => setEdgeDelay(link.id, v)} />
        </Field>
      ))}
    </Group>
  )
}
