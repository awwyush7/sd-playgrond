import type { NodeMetrics } from '../types'

export type NodeState = 'idle' | 'ok' | 'strained' | 'failing'

export const STATE_NAMES: Record<NodeState, string> = {
  idle: 'No traffic', ok: 'Working', strained: 'Under strain', failing: 'Failing',
}

const FAILING_PCT = 10
const SOME_FAIL_PCT = 1

// The one rule for how the state of a node is shown, everywhere on the site
export function nodeState(m: NodeMetrics | undefined): NodeState {
  if (!m) return 'idle'
  if (m.errorRate >= FAILING_PCT) return 'failing'
  const full = m.capacity > 0 && m.queueDepth > 0 && m.busy >= m.capacity
  if (full || m.errorRate >= SOME_FAIL_PCT) return 'strained'
  return m.throughput > 0 || m.busy > 0 ? 'ok' : 'idle'
}
