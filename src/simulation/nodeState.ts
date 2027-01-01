import type { NodeMetrics } from '../types'

export type NodeState = 'idle' | 'ok' | 'waiting' | 'failing'

export const STATE_NAMES: Record<NodeState, string> = {
  idle: 'No traffic', ok: 'Working', waiting: 'Full, requests are waiting', failing: 'Failing',
}

const FAILING_PCT = 10

// The one rule for how the state of a node is shown, everywhere on the site
export function nodeState(m: NodeMetrics | undefined): NodeState {
  if (!m) return 'idle'
  if (m.errorRate >= FAILING_PCT) return 'failing'
  if (m.capacity > 0 && m.queueDepth > 0 && m.busy >= m.capacity) return 'waiting'
  return m.throughput > 0 || m.busy > 0 ? 'ok' : 'idle'
}
