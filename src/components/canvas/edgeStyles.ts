import { nodeState } from '../../simulation/nodeState'
import type { AppEdge, AppNode, NodeMetrics } from '../../types'
import { trafficOf } from '../../utils/traffic'
import { edgeDelay } from '../../simulation/engine'

const IDLE_WIDTH = 2
const NORMAL_WIDTH = 5
const MAX_WIDTH = 18
// A link with a network delay says how long, in the type used for measurements
const DELAY_LABEL = { fill: 'var(--ink-2)', fontFamily: 'var(--font-mono)', fontSize: 13, transform: 'translateY(-14px)' }

/*
 * A line is as thick as the traffic in it, compared with what the clients send in total. So a retry
 * storm shows up as a line that is four times as thick as the one before it. It turns red when the
 * node behind it fails.
 */
export function styleEdges(edges: AppEdge[], nodes: AppNode[], metrics: Map<string, NodeMetrics>, traffic: Map<string, number>, highlighted: string | null): AppEdge[] {
  const sent = trafficOf(nodes)
  return edges.map(edge => {
    const calls = traffic.get(edge.id)
    const width = calls === undefined || sent === 0 ? IDLE_WIDTH : Math.min(MAX_WIDTH, Math.max(IDLE_WIDTH, Math.round((NORMAL_WIDTH * calls) / sent)))
    const failing = nodeState(metrics.get(edge.target)) === 'failing'
    const delay = edgeDelay(edge)
    return {
      ...edge,
      type: 'smoothstep',
      ...(delay > 0 && { label: `${delay}ms`, labelShowBg: false, labelStyle: DELAY_LABEL }),
      style: { strokeWidth: edge.id === highlighted ? NORMAL_WIDTH : width },
      className: edge.id === highlighted ? 'is-inspected' : failing ? 'is-failing' : '',
    }
  })
}
