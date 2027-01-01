import LZString from 'lz-string'
import { nanoid } from 'nanoid'
import type { AppNode, AppEdge, NodeType } from '../types'

const NODE_TYPES: NodeType[] = ['client', 'gateway', 'load-balancer', 'service', 'cache', 'database']
const MAX_RPS = 1000  // a link must not be able to freeze the browser of the person who opens it

interface SerializedGraph {
  nodes: AppNode[]
  edges: AppEdge[]
}

// Leaves out what the canvas adds for itself (sizes, selection), which keeps links short
export function serializeGraph(nodes: AppNode[], edges: AppEdge[]): string {
  const data: SerializedGraph = {
    nodes: nodes.map(({ id, type, position, data }) => ({ id, type, position, data })),
    edges: edges.map(({ id, source, target }) => ({ id, source, target, type: 'default' })),
  }
  const json = JSON.stringify(data)
  return LZString.compressToEncodedURIComponent(json)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

// Links come from other people and may be cut off or edited, so nothing in them is taken on trust
function isNode(value: unknown): value is AppNode {
  if (!isObject(value) || typeof value.id !== 'string' || !isObject(value.position) || !isObject(value.data)) return false
  const { position, data } = value
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return false
  if (!NODE_TYPES.includes(data.nodeType as NodeType) || typeof data.label !== 'string' || !isObject(data.config)) return false
  if (data.nodeType === 'gateway' && !Array.isArray(data.config.rules)) return false
  return data.nodeType !== 'client' || !('routes' in data.config) || Array.isArray(data.config.routes)
}

function isEdge(value: unknown): value is AppEdge {
  return isObject(value) && [value.id, value.source, value.target].every(v => typeof v === 'string')
}

function limitTraffic(node: AppNode): AppNode {
  const cfg = node.data.config
  if (cfg.nodeType !== 'client') return node
  const routes = cfg.routes.map(r => ({ ...r, rps: Math.min(MAX_RPS, Math.max(0, Number(r.rps) || 0)) }))
  return { ...node, data: { ...node.data, config: { ...cfg, routes } } }
}

// Migrate older graph formats to current format (routes with per-route rps)
function migrateGraph(graph: SerializedGraph): SerializedGraph {
  const nodes = graph.nodes.map(node => {
    if (node.data.nodeType !== 'client') return node
    const cfg = node.data.config as unknown as Record<string, unknown>

    // Phase 1: { rps, method, path } — no routes array
    if (!('routes' in cfg)) {
      const method = (cfg['method'] as string) ?? 'GET'
      const path = (cfg['path'] as string) ?? '/api'
      const rps = (cfg['rps'] as number) ?? 5
      const migratedCfg = { nodeType: 'client' as const, routes: [{ id: nanoid(6), method, path, rps }] }
      return { ...node, data: { ...node.data, config: migratedCfg } } as typeof node
    }

    const routes = cfg['routes'] as Array<Record<string, unknown>>

    // Phase 2a: { rps, routes[{ weight }] } — weight-based, rps at top level
    if (routes.length > 0 && 'weight' in routes[0]) {
      const topRps = (cfg['rps'] as number) ?? 10
      const totalWeight = routes.reduce((s, r) => s + ((r['weight'] as number) ?? 1), 0)
      const migratedRoutes = routes.map(r => ({
        id: (r['id'] as string) ?? nanoid(6),
        method: (r['method'] as string) ?? 'GET',
        path: (r['path'] as string) ?? '/api',
        rps: Math.max(1, Math.round(topRps * ((r['weight'] as number) ?? 1) / totalWeight)),
      }))
      const migratedCfg = { nodeType: 'client' as const, routes: migratedRoutes }
      return { ...node, data: { ...node.data, config: migratedCfg } } as typeof node
    }

    return node  // already current format
  })
  return { nodes, edges: graph.edges }
}

export function deserializeGraph(param: string): SerializedGraph {
  const json = LZString.decompressFromEncodedURIComponent(param)
  if (!json) throw new Error('Invalid share URL: decompression failed')
  const parsed = JSON.parse(json) as unknown
  if (
    !isObject(parsed) ||
    !Array.isArray(parsed.nodes) || !parsed.nodes.every(isNode) ||
    !Array.isArray(parsed.edges) || !parsed.edges.every(isEdge)
  ) {
    throw new Error('Invalid share URL: malformed graph data')
  }
  const { nodes, edges } = migrateGraph({ nodes: parsed.nodes, edges: parsed.edges })
  return { nodes: nodes.map(limitTraffic), edges }
}
