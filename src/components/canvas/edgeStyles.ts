import { nodeState } from '../../simulation/nodeState'
import type { AppEdge, AppNode, NodeMetrics } from '../../types'

const IDLE_WIDTH = 2
const NORMAL_WIDTH = 5
const MAX_WIDTH = 18

/*
 * A line is as thick as the traffic in it, compared with what the clients send in total. So a retry
 * storm shows up as a line that is four times as thick as the one before it. It turns red when the
 * node behind it fails.
 */
export function styleEdges(edges: AppEdge[], nodes: AppNode[], metrics: Map<string, NodeMetrics>, traffic: Map<string, number>, highlighted: string | null): AppEdge[] {
  const sent = nodes.reduce((sum, { data: { config } }) => sum + (config.nodeType === 'client' ? config.routes.reduce((s, r) => s + r.rps, 0) : 0), 0)
  return edges.map(edge => {
    const calls = traffic.get(edge.id)
    const width = calls === undefined || sent === 0 ? IDLE_WIDTH : Math.min(MAX_WIDTH, Math.max(IDLE_WIDTH, Math.round((NORMAL_WIDTH * calls) / sent)))
    const failing = nodeState(metrics.get(edge.target)) === 'failing'
    return {
      ...edge,
      type: 'smoothstep',
      style: { strokeWidth: edge.id === highlighted ? NORMAL_WIDTH : width },
      className: edge.id === highlighted ? 'is-inspected' : failing ? 'is-failing' : '',
    }
  })
}
