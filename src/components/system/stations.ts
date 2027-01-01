import { nodeState, type NodeState } from '../../simulation/nodeState'
import type { AppEdge, AppNode, NodeMetrics } from '../../types'

export interface Station { id: string; name: string; column: number; row: number; state: NodeState; rate: string; note: string }
export interface Link { id: string; from: string; to: string; perSecond: number; failing: boolean }
export interface Board { columns: number; rows: number; stations: Station[]; links: Link[] }

const ranks = (values: number[]) => [...new Set(values)].sort((a, b) => a - b)

// Turns a system into columns of stations. `row` can lie between two rows, for a node that is
// centered next to a stack of others.
export function boardOf(nodes: AppNode[], edges: AppEdge[], metrics: Map<string, NodeMetrics>, traffic: Map<string, number>): Board {
  const xs = ranks(nodes.map(n => n.position.x))
  const rows = Math.max(1, ...xs.map(x => nodes.filter(n => n.position.x === x).length))
  const ys = nodes.map(n => n.position.y)
  const top = Math.min(...ys)
  const height = Math.max(...ys) - top
  return {
    columns: xs.length,
    rows,
    stations: nodes.map(n => {
      const m = metrics.get(n.id)
      return {
        id: n.id, name: n.data.label, state: nodeState(m),
        column: xs.indexOf(n.position.x), row: height > 0 ? ((n.position.y - top) / height) * (rows - 1) : 0,
        rate: `${m?.throughput ?? 0}/s`, note: noteOf(m),
      }
    }),
    links: edges.map(e => ({
      id: e.id, from: e.source, to: e.target, perSecond: traffic.get(e.id) ?? 0, failing: nodeState(metrics.get(e.target)) === 'failing',
    })),
  }
}

// The one fact that says most about the node right now
function noteOf(m: NodeMetrics | undefined): string {
  if (!m || (m.throughput === 0 && m.queueDepth === 0)) return ''
  if (m.queueDepth > 0) return `${m.queueDepth} waiting`
  return `${Math.round(m.errorRate)}% fail`
}
