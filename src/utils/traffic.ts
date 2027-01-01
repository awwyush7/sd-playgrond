import type { AppNode } from '../types'

// Requests per second that all clients of a system send together
export function trafficOf(nodes: AppNode[]): number {
  return nodes.reduce((sum, { data: { config } }) => sum + (config.nodeType === 'client' ? config.routes.reduce((s, r) => s + r.rps, 0) : 0), 0)
}
