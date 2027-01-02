import type { Node, Edge } from '@xyflow/react'

// ─── Enums / Literals ───────────────────────────────────────────────────────

export type NodeType =
  | 'client'
  | 'gateway'
  | 'load-balancer'
  | 'service'
  | 'cache'
  | 'database'

export type NodeStatus = 'idle' | 'active' | 'error' | 'saturated'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'

export type SimulationStatus = 'idle' | 'running' | 'inspecting' | 'paused'

export type PacketStatus = 'pending' | 'in-flight' | 'completed' | 'failed' | 'dropped'

export type TraceOutcome =
  | 'forwarded'
  | 'processed'
  | 'cache-hit'
  | 'cache-miss'
  | 'queued'
  | 'dropped'
  | 'error'

export type LBAlgorithm = 'round-robin' | 'least-connections' | 'key-hash'

export type BreakerState = 'closed' | 'open' | 'half-open'

// ─── Node Configs (discriminated by nodeType) ────────────────────────────────

export interface RoutingRule {
  id: string
  method: HttpMethod
  pathPrefix: string
  targetNodeId: string
}

export interface RouteEntry {
  id: string
  method: HttpMethod
  path: string
  rps: number  // requests per second for this specific route
  keys?: number        // how many different items the requests ask for; 1 if not set
  hotKeyPct?: number   // % of requests that all ask for the same item, on top of its normal share
}

export interface ClientConfig {
  nodeType: 'client'
  routes: RouteEntry[]  // total RPS = sum of route RPS values
}

export interface GatewayConfig {
  nodeType: 'gateway'
  rules: RoutingRule[]
}

export interface LoadBalancerConfig {
  nodeType: 'load-balancer'
  algorithm: LBAlgorithm
  copiesPerKey?: number  // key-hash only: how many targets hold a copy of each key
}

export interface ServiceConfig {
  nodeType: 'service'
  latencyMs: number
  errorRate: number
  // Optional so graphs shared before these fields existed keep loading (see SERVICE_DEFAULTS)
  workers?: number         // requests handled at once; a worker is held while it waits on a dependency
  timeoutMs?: number       // how long to wait for a dependency before giving up on the attempt
  maxRetries?: number      // extra attempts after the first one fails
  backoffMs?: number       // base wait before a retry; doubles each time, with jitter
  retryBudgetPct?: number  // retries allowed as a % of first attempts; 100 or more = no limit
  queueLimit?: number      // requests that may wait for a worker; the rest are refused at once
  breakerPct?: number      // stop calling the dependency when this % of recent calls failed; 0 = no breaker
  breakerCooldownMs?: number  // how long the breaker stays open before it lets one trial call through
  onDependencyFailure?: 'error' | 'fallback'  // fallback = answer without the dependency
  callOrder?: 'sequential' | 'parallel'  // with more than one dependency: one after another, or all at once
}

export interface CacheConfig {
  nodeType: 'cache'
  hitRate: number
  hitLatencyMs: number
  missLatencyMs: number
  ttlMs?: number               // when set, entries are stored and expire, and hitRate is not used
  coalesce?: 'off' | 'on'      // on = only one request per key goes to the database, the others wait for it
}

export interface DatabaseConfig {
  nodeType: 'database'
  queryLatencyMs: number
  connectionPoolSize: number
  maxThroughput: number
}

export type NodeConfig =
  | ClientConfig
  | GatewayConfig
  | LoadBalancerConfig
  | ServiceConfig
  | CacheConfig
  | DatabaseConfig

// ─── ReactFlow Node Data ─────────────────────────────────────────────────────

export interface AppNodeData extends Record<string, unknown> {
  nodeType: NodeType
  label: string
  config: NodeConfig
  status: NodeStatus
}

export type AppNode = Node<AppNodeData>
// delayMs is the one-way network delay of the link, paid on the request and again on the answer
// onFailure on a link from a service: 'continue' means the service can answer without this call
export interface AppEdgeData extends Record<string, unknown> {
  delayMs?: number
  onFailure?: 'error' | 'continue'
}

export type AppEdge = Edge<AppEdgeData>

// ─── Simulation Types ────────────────────────────────────────────────────────

// A dot on the canvas. Only a sample of the simulated requests is drawn.
export interface AnimatedPacket {
  id: number
  nodeId: string          // where it is heading, or where it failed
  edgeId: string | null
  startedAt: number       // wall-clock ms
  transitMs: number
  kind: 'request' | 'retry' | 'failure'
}

export interface HopRecord {
  nodeId: string
  edgeId: string | null
  decision: string
  latencyMs: number
  timestamp: number
}

export interface Packet {
  id: string
  sourceNodeId: string
  currentNodeId: string
  currentEdgeId: string | null
  progress: number
  transitMs: number       // duration of current edge transit (for smooth animation)
  transitStartTime: number // wall-clock ms when current edge transit began
  status: PacketStatus
  method: HttpMethod
  path: string
  startTime: number
  completedAt: number | null
  hops: HopRecord[]
}

export interface NodeMetrics {
  throughput: number   // requests finished per second
  errorRate: number    // % of finished requests that failed
  p99Latency: number   // includes time spent queueing and waiting on dependencies
  queueDepth: number   // requests waiting for a worker or connection
  busy: number         // workers or connections in use
  capacity: number     // workers or connections available; 0 = not limited
  hitRate?: number     // caches: % of lookups in the window that were hits
  breaker?: BreakerState  // services that have a circuit breaker
}

// One second of end-to-end results, as the client sees them
export interface HistoryPoint {
  second: number
  succeeded: number
  failed: number
  p99Latency: number | null  // null when nothing succeeded in that second
}

// A temporary fault injected by a drill
export interface Disturbance {
  nodeId: string
  fromMs: number
  untilMs: number
  latencyFactor: number
  lostPct?: number   // % of calls to this node that never get an answer
}

export interface TraceStep {
  stepIndex: number
  nodeId: string
  edgeId: string | null
  decision: string
  latencyMs: number
  cumulativeLatencyMs: number
  outcome: TraceOutcome
}

export interface ValidationError {
  id: string
  type: 'error' | 'warning'
  hint?: boolean   // true = architectural hint, rendered differently than a structural warning
  nodeId?: string
  edgeId?: string
  message: string
}

// ─── Route Result (returned by router.ts) ───────────────────────────────────

export type RouteResult =
  | { outcome: 'forwarded'; targetNodeId: string; edgeId: string; decision: string; latencyMs: number }
  | { outcome: 'dropped'; reason: string; latencyMs: 0 }
  | { outcome: 'processed'; latencyMs: number; decision: string }
  | { outcome: 'error'; latencyMs: number; decision: string }
  | { outcome: 'cache-hit'; latencyMs: number; decision: string }
  | { outcome: 'cache-miss'; nextNodeId: string; edgeId: string; latencyMs: number; decision: string }
