import type { AppNode, AppEdge, NodeConfig } from '../types'

export function node(id: string, label: string, x: number, y: number, config: NodeConfig): AppNode {
  return {
    id, type: config.nodeType, position: { x, y },
    data: { nodeType: config.nodeType, label, config, status: 'idle' },
  }
}

export function edge(source: string, target: string, delayMs = 0): AppEdge {
  return { id: `${source}-${target}`, source, target, type: 'default', ...(delayMs > 0 && { data: { delayMs } }) }
}
