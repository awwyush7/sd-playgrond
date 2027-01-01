import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'
import type { AppNode, NodeMetrics } from '../../types'

interface Observation { text: string; kind: 'warn' | 'good' }

function observe(nodes: AppNode[], metrics: Map<string, NodeMetrics>, succeeded: number, failed: number): Observation | null {
  let bottleneck: { node: AppNode; m: NodeMetrics } | null = null
  for (const node of nodes) {
    const m = metrics.get(node.id)
    if (!m || m.capacity === 0 || m.busy < m.capacity || m.queueDepth <= 5) continue
    if (!bottleneck || m.queueDepth > bottleneck.m.queueDepth) bottleneck = { node, m }
  }
  if (bottleneck) {
    const { node, m } = bottleneck
    const unit = node.data.nodeType === 'database' ? 'connections' : 'workers'
    return { kind: 'warn', text: `${node.data.label}: all ${m.capacity} ${unit} are busy and ${m.queueDepth} requests are waiting. This is the bottleneck.` }
  }
  const total = succeeded + failed
  if (total > 50 && failed / total > 0.05) {
    return { kind: 'warn', text: `${Math.round((failed / total) * 100)}% of requests have failed since the start. Check error rates, timeouts and routing rules.` }
  }
  if (total > 50) return { kind: 'good', text: 'Nothing is waiting in line. Raise the client traffic to find the breaking point.' }
  return null
}

export function SimObserver() {
  const status = useSimulationStore(s => s.status)
  const metrics = useSimulationStore(s => s.metrics)
  const failed = useSimulationStore(s => s.failedCount)
  const succeeded = useSimulationStore(s => s.succeededCount)
  const nodes = useGraphStore(s => s.nodes)

  const tooMuch = useSimulationStore(s => s.tooMuch)

  const observation = tooMuch && status === 'idle'
    ? { kind: 'warn' as const, text: 'The run was stopped. This system makes more calls than your browser can simulate. Lower the traffic or the number of retries.' }
    : status === 'running' ? observe(nodes, metrics, succeeded, failed) : null
  if (!observation) return null

  return (
    <p className={`absolute bottom-4 left-4 max-w-[300px] rounded-md border bg-[#17181c] px-3 py-2 text-[12px] leading-relaxed z-10 ${observation.kind === 'warn' ? 'border-orange-400/40 text-orange-200' : 'border-white/15 text-white/70'}`}>
      {observation.text}
    </p>
  )
}
