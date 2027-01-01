import type { AppEdge, AppNode, HttpMethod, LBAlgorithm, NodeConfig, RouteEntry, RoutingRule } from '../types'

/*
 * Links come from other people and may be cut off, edited or hostile. So nothing in them is passed on:
 * every node is built again from the fields we know, with each value checked and kept within limits.
 * Anything that cannot be understood makes the whole link invalid.
 */

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']
const ALGORITHMS: LBAlgorithm[] = ['round-robin', 'least-connections', 'key-hash']
const MAX_NODES = 200
const MAX_EDGES = 600
const MAX_ENTRIES = 50
const MAX_TOTAL_RPS = 2000
const MAX_EDGE_DELAY_MS = 10_000

type Fields = Record<string, unknown>

export function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function fail(what: string): never {
  throw new Error(`Invalid share URL: ${what}`)
}

function text(value: unknown, what: string, limit = 200): string {
  return typeof value === 'string' ? value.slice(0, limit) : fail(what)
}

function list(value: unknown, what: string, limit: number): Fields[] {
  return Array.isArray(value) && value.length <= limit && value.every(isObject) ? value : fail(what)
}

function number(value: unknown, what: string, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fail(what)
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], what: string): T {
  return allowed.find(a => a === value) ?? fail(what)
}

// Settings that older links do not have are left out, so the defaults apply
function optional<T>(from: Fields, key: string, read: (value: unknown, what: string) => T): Record<string, T> {
  return from[key] === undefined || from[key] === null ? {} : { [key]: read(from[key], key) }
}
const within = (min: number, max: number) => (value: unknown, what: string) => number(value, what, min, max)
const choice = <T extends string>(...allowed: T[]) => (value: unknown, what: string) => oneOf(value, allowed, what)

const ms = within(0, 600_000)
const percent = within(0, 100)

function readRoute(r: Fields): RouteEntry {
  return {
    id: text(r.id, 'route id'), method: oneOf(r.method, METHODS, 'method'), path: text(r.path, 'path'),
    rps: number(r.rps, 'rps', 0, MAX_TOTAL_RPS),
    ...optional(r, 'keys', within(1, 100_000)), ...optional(r, 'hotKeyPct', percent),
  }
}

function readRule(r: Fields): RoutingRule {
  return {
    id: text(r.id, 'rule id'), method: oneOf(r.method, METHODS, 'method'),
    pathPrefix: text(r.pathPrefix, 'path prefix'), targetNodeId: text(r.targetNodeId, 'rule target'),
  }
}

function readConfig(nodeType: unknown, c: Fields): NodeConfig {
  switch (nodeType) {
    case 'client':
      return { nodeType, routes: list(c.routes, 'routes', MAX_ENTRIES).map(readRoute) }
    case 'gateway':
      return { nodeType, rules: list(c.rules, 'rules', MAX_ENTRIES).map(readRule) }
    case 'load-balancer':
      return { nodeType, algorithm: oneOf(c.algorithm, ALGORITHMS, 'algorithm'), ...optional(c, 'copiesPerKey', within(1, MAX_NODES)) }
    case 'service':
      return {
        nodeType, latencyMs: ms(c.latencyMs, 'latency'), errorRate: percent(c.errorRate, 'error rate'),
        ...optional(c, 'workers', within(1, 100_000)), ...optional(c, 'timeoutMs', within(1, 600_000)),
        ...optional(c, 'maxRetries', within(0, 10)), ...optional(c, 'backoffMs', ms),
        ...optional(c, 'retryBudgetPct', percent), ...optional(c, 'queueLimit', within(0, 100_000)),
        ...optional(c, 'breakerPct', percent), ...optional(c, 'breakerCooldownMs', within(1, 600_000)),
        ...optional(c, 'onDependencyFailure', choice('error', 'fallback')),
        ...optional(c, 'callOrder', choice('sequential', 'parallel')),
      }
    case 'cache':
      return {
        nodeType, hitRate: percent(c.hitRate, 'hit rate'),
        hitLatencyMs: ms(c.hitLatencyMs, 'hit latency'), missLatencyMs: ms(c.missLatencyMs, 'miss latency'),
        ...optional(c, 'ttlMs', within(1, 86_400_000)), ...optional(c, 'coalesce', choice('off', 'on')),
      }
    case 'database':
      return {
        nodeType, queryLatencyMs: ms(c.queryLatencyMs, 'query latency'),
        connectionPoolSize: number(c.connectionPoolSize, 'pool', 1, 100_000), maxThroughput: number(c.maxThroughput, 'throughput', 1, 1_000_000),
      }
    default:
      return fail('unknown kind of node')
  }
}

function readNode(n: Fields): AppNode {
  if (!isObject(n.position) || !isObject(n.data) || !isObject(n.data.config)) fail('incomplete node')
  const config = readConfig(n.data.nodeType, n.data.config)
  return {
    id: text(n.id, 'node id'), type: config.nodeType,
    position: { x: number(n.position.x, 'position', -1e6, 1e6), y: number(n.position.y, 'position', -1e6, 1e6) },
    data: { nodeType: config.nodeType, label: text(n.data.label, 'label'), config, status: 'idle' },
  }
}

// All clients together must stay within what a browser can simulate, and keep their proportions
function limitTraffic(nodes: AppNode[]): AppNode[] {
  const routesOf = (n: AppNode) => (n.data.config.nodeType === 'client' ? n.data.config.routes : [])
  const total = nodes.flatMap(routesOf).reduce((sum, r) => sum + r.rps, 0)
  if (total <= MAX_TOTAL_RPS) return nodes
  return nodes.map(n => (n.data.config.nodeType !== 'client' ? n : {
    ...n, data: { ...n.data, config: { ...n.data.config, routes: routesOf(n).map(r => ({ ...r, rps: (r.rps * MAX_TOTAL_RPS) / total })) } },
  }))
}

function readEdge(e: Fields): AppEdge {
  const edge: AppEdge = { id: text(e.id, 'edge id'), source: text(e.source, 'edge source'), target: text(e.target, 'edge target'), type: 'default' }
  if (e.data === undefined || e.data === null) return edge
  if (!isObject(e.data)) fail('edge data')
  const { delayMs } = optional(e.data, 'delayMs', within(0, MAX_EDGE_DELAY_MS))
  const { onFailure } = optional(e.data, 'onFailure', choice('error', 'continue'))
  const data = { ...(delayMs && { delayMs }), ...(onFailure === 'continue' && { onFailure }) }
  return Object.keys(data).length > 0 ? { ...edge, data } : edge
}

export function readGraph(nodes: unknown, edges: unknown): { nodes: AppNode[]; edges: AppEdge[] } {
  const read = list(nodes, 'nodes', MAX_NODES).map(readNode)
  if (new Set(read.map(n => n.id)).size !== read.length) fail('two nodes with the same id')
  return {
    nodes: limitTraffic(read),
    edges: list(edges, 'edges', MAX_EDGES).map(readEdge),
  }
}
