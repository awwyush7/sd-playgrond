import type {
  AppNode, AppEdge, HttpMethod, NodeMetrics, HistoryPoint, Disturbance,
  BreakerState, RouteEntry, ClientConfig, GatewayConfig, LoadBalancerConfig, ServiceConfig, CacheConfig, DatabaseConfig,
} from '../types'
import { createRandom, exponential } from './random'
import { EventQueue } from './eventQueue'

/*
 * Discrete-event simulation of synchronous request/response calls.
 *
 * It runs on simulated time and never reads the clock, so the same graph and seed always give the
 * same result. The canvas advances it in small steps; a drill verdict runs a whole minute at once.
 *
 * What is modelled:
 *  - Clients send Poisson traffic. Real arrivals bunch up, which is why a system needs headroom.
 *  - A service has a fixed number of workers. A worker is held for the whole request, including the
 *    wait on its dependency, so a slow dependency can use up every worker.
 *  - A database has a connection pool. Queries beyond it wait in line. maxThroughput is a ceiling:
 *    connections past that point only make each query slower.
 *  - When a caller times out it stops waiting, but the work it asked for still runs. This wasted
 *    work is what keeps a retry storm alive.
 *  - A service calls every dependency it is connected to, one after another or all at once. It answers
 *    when all have answered, or as soon as one fails for good. A link marked 'continue' may fail: the
 *    service waits for it as usual, then carries on without it.
 *  - A circuit breaker watches the last calls to each dependency. When too many fail it opens, and calls
 *    fail at once without being sent. After a cooldown it lets one trial call through.
 *  - A cache with a TTL stores real entries per key. While an entry is missing, every request for it
 *    goes to the database, unless the cache merges them into one.
 *  - A request can carry a key. Key-hash routing always sends the same key to the same targets.
 *  - A link can have a network delay. It is paid on the way there and again on the way back, counts
 *    against the caller's timeout and holds the caller's worker, but is not part of the far node's time.
 */

export const SERVICE_DEFAULTS = {
  workers: 200, timeoutMs: 5000, maxRetries: 0, backoffMs: 100, retryBudgetPct: 100,
  queueLimit: 1000, breakerPct: 0, breakerCooldownMs: 5000,
}

const CLIENT_TIMEOUT_MS = 10_000
const ROUTER_LATENCY_MS = 1
const DATABASE_QUEUE_LIMIT = 20_000
const METRICS_WINDOW_MS = 2000
const RETRY_BUDGET_BURST = 10
const BREAKER_WINDOW = 20  // the breaker judges the last 20 calls
const MAX_EDGE_DELAY_MS = 10_000

export function edgeDelay(edge: AppEdge): number {
  const delay = edge.data?.delayMs
  return typeof delay === 'number' && Number.isFinite(delay) ? Math.min(MAX_EDGE_DELAY_MS, Math.max(0, delay)) : 0
}

interface Call {
  method: HttpMethod
  path: string
  key: number                      // which item the request asks for
  arrivedAt: number
  settled: boolean                 // the caller already has an answer or has given up
  onDone: (ok: boolean) => void
}

interface Breaker {
  state: BreakerState
  recent: boolean[]   // results of the last calls, oldest first
  openUntil: number
  era: number         // goes up on every change of state, so late answers from before it are ignored
}

interface NodeState {
  busy: number
  queue: Call[]
  queueHead: number
  finished: Array<{ at: number; latency: number; ok: boolean }>
  nextTarget: number               // round-robin position
  outstanding: Map<string, number> // open requests per target, for least-connections
  retryTokens: number
  breakers: Map<string, Breaker>  // one per dependency
  entries: Map<number, number>     // cached key -> time it expires
  loading: Map<number, Call[]>     // key -> requests waiting for the one call that is fetching it
  lookups: Array<{ at: number; hit: boolean }>
}

export interface RequestResult { startedAt: number; latency: number; ok: boolean }

export interface Hop { edgeId: string; targetNodeId: string; isRetry: boolean }

interface SimulationOptions {
  nodes: AppNode[]
  edges: AppEdge[]
  seed?: number
  disturbances?: Disturbance[]
  onHop?: (hop: Hop) => void
  onNodeFailure?: (nodeId: string) => void
  onResult?: (result: RequestResult) => void
}

export interface Simulation {
  readonly now: number
  succeeded: number
  failed: number
  setGraph: (nodes: AppNode[], edges: AppEdge[]) => void
  // Returns false when it stopped early because the limit on events was reached
  advanceTo: (timeMs: number, maxEvents?: number) => boolean
  metrics: () => Map<string, NodeMetrics>
  history: () => HistoryPoint[]
}

export function percentile(values: number[], fraction: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)]
}

export function createSimulation(options: SimulationOptions): Simulation {
  const random = createRandom(options.seed ?? 1)
  const events = new EventQueue()
  const states = new Map<string, NodeState>()
  const arrivals = new Map<string, { rps: number }>()
  const seconds = new Map<number, { latencies: number[]; failed: number }>()

  let now = 0
  let nodes = new Map<string, AppNode>()
  let outgoing = new Map<string, AppEdge[]>()

  function after(delay: number, run: () => void) { events.push(now + delay, run) }

  function stateOf(nodeId: string): NodeState {
    let state = states.get(nodeId)
    if (!state) {
      state = {
        busy: 0, queue: [], queueHead: 0, finished: [], nextTarget: 0,
        outstanding: new Map(), retryTokens: RETRY_BUDGET_BURST,
        breakers: new Map(),
        entries: new Map(), loading: new Map(), lookups: [],
      }
      states.set(nodeId, state)
    }
    return state
  }

  // Service time varies around its mean: half fixed, half exponential.
  function duration(mean: number): number { return mean * 0.5 + exponential(random, mean * 0.5) }

  function latencyFactor(nodeId: string): number {
    let factor = 1
    for (const d of options.disturbances ?? []) {
      if (d.nodeId === nodeId && now >= d.fromMs && now < d.untilMs) factor *= d.latencyFactor
    }
    return factor
  }

  // Uses a random number only when a fault that loses calls is active, so other graphs replay unchanged
  function isLost(nodeId: string): boolean {
    return (options.disturbances ?? []).some(d =>
      d.nodeId === nodeId && d.lostPct !== undefined && now >= d.fromMs && now < d.untilMs && random() < d.lostPct / 100)
  }

  function capacityOf(node: AppNode): number {
    const cfg = node.data.config
    if (cfg.nodeType === 'service') return Math.max(1, cfg.workers ?? SERVICE_DEFAULTS.workers)
    if (cfg.nodeType === 'database') return Math.max(1, cfg.connectionPoolSize)
    return 0
  }

  // ── Calls between nodes ──────────────────────────────────────────────────

  function send(edge: AppEdge, from: Pick<Call, 'method' | 'path' | 'key'>, timeoutMs: number, isRetry: boolean, onDone: (ok: boolean) => void) {
    options.onHop?.({ edgeId: edge.id, targetNodeId: edge.target, isRetry })
    const delay = edgeDelay(edge)
    // The caller's view: the first of the answer and the timeout counts
    const settle = (ok: boolean) => {
      if (call.settled) return
      call.settled = true
      onDone(ok)
    }
    const call: Call = {
      method: from.method, path: from.path, key: from.key, arrivedAt: now, settled: false,
      // The far node answers; the answer reaches the caller one delay later
      onDone: delay > 0 ? ok => after(delay, () => settle(ok)) : settle,
    }
    if (timeoutMs !== Infinity) after(timeoutMs, () => settle(false))
    if (isLost(edge.target)) {
      // A caller without a timeout of its own notices a dead connection in the end
      if (timeoutMs === Infinity) after(CLIENT_TIMEOUT_MS, () => settle(false))
      return
    }
    if (delay === 0) return arrive(edge.target, call)
    after(delay, () => {
      call.arrivedAt = now
      arrive(edge.target, call)
    })
  }

  function arrive(nodeId: string, call: Call) {
    const node = nodes.get(nodeId)
    if (!node) return call.onDone(false)
    const cfg = node.data.config

    switch (cfg.nodeType) {
      case 'client':
        return complete(nodeId, call, false)
      case 'gateway':
        return after(ROUTER_LATENCY_MS, () => route(node, cfg, call))
      case 'load-balancer':
        return after(ROUTER_LATENCY_MS, () => balance(node, cfg, call))
      case 'cache':
        return lookUp(node, cfg, call)
      case 'service':
      case 'database': {
        const state = stateOf(nodeId)
        if (state.busy < capacityOf(node)) return start(node, call)
        const limit = cfg.nodeType === 'service' ? cfg.queueLimit ?? SERVICE_DEFAULTS.queueLimit : DATABASE_QUEUE_LIMIT
        if (state.queue.length - state.queueHead >= limit) return complete(nodeId, call, false)
        state.queue.push(call)
      }
    }
  }

  function complete(nodeId: string, call: Call, ok: boolean) {
    stateOf(nodeId).finished.push({ at: now, latency: now - call.arrivedAt, ok })
    if (!ok) options.onNodeFailure?.(nodeId)
    call.onDone(ok)
  }

  function forward(nodeId: string, edge: AppEdge | undefined, call: Call) {
    if (!edge) return complete(nodeId, call, false)
    send(edge, call, Infinity, false, ok => complete(nodeId, call, ok))
  }

  function route(node: AppNode, cfg: GatewayConfig, call: Call) {
    const rule = cfg.rules.find(r => r.method === call.method && call.path.startsWith(r.pathPrefix))
    forward(node.id, outgoing.get(node.id)?.find(e => e.target === rule?.targetNodeId), call)
  }

  function balance(node: AppNode, cfg: LoadBalancerConfig, call: Call) {
    const targets = outgoing.get(node.id) ?? []
    if (targets.length === 0) return complete(node.id, call, false)
    const state = stateOf(node.id)
    const open = (edge: AppEdge) => state.outstanding.get(edge.target) ?? 0

    // Least-connections also starts from the rotating position, so ties are shared evenly.
    const turn = state.nextTarget++
    const first = turn % targets.length
    let edge = targets[first]
    if (cfg.algorithm === 'least-connections') {
      for (let i = 1; i < targets.length; i++) {
        const candidate = targets[(first + i) % targets.length]
        if (open(candidate) < open(edge)) edge = candidate
      }
    } else if (cfg.algorithm === 'key-hash') {
      const copies = Math.max(1, Math.min(targets.length, Math.floor(cfg.copiesPerKey ?? 1)))
      edge = targets[(call.key + (turn % copies)) % targets.length]
    }

    state.outstanding.set(edge.target, open(edge) + 1)
    send(edge, call, Infinity, false, ok => {
      state.outstanding.set(edge.target, open(edge) - 1)
      complete(node.id, call, ok)
    })
  }

  function lookUp(node: AppNode, cfg: CacheConfig, call: Call) {
    if (cfg.ttlMs) return lookUpEntry(node, cfg, cfg.ttlMs, call)
    const hit = random() < cfg.hitRate / 100
    const next = outgoing.get(node.id)?.[0]
    after(duration(hit ? cfg.hitLatencyMs : cfg.missLatencyMs), () => {
      if (hit || !next) complete(node.id, call, true)
      else forward(node.id, next, call)
    })
  }

  function lookUpEntry(node: AppNode, cfg: CacheConfig, ttlMs: number, call: Call) {
    const state = stateOf(node.id)
    const hit = (state.entries.get(call.key) ?? -1) > now
    const next = outgoing.get(node.id)?.[0]
    state.lookups.push({ at: now, hit })
    if (hit) return after(duration(cfg.hitLatencyMs), () => complete(node.id, call, true))
    // An entry that is still fresh keeps its expiry, even if a slower query for it finishes later
    const store = () => { if ((state.entries.get(call.key) ?? -1) <= now) state.entries.set(call.key, now + ttlMs) }
    if (!next) {
      return after(duration(cfg.missLatencyMs), () => {
        store()
        complete(node.id, call, true)
      })
    }

    const merge = cfg.coalesce === 'on'
    const waiting = state.loading.get(call.key)
    if (merge && waiting) {
      waiting.push(call)
      return
    }
    if (merge) state.loading.set(call.key, [])
    after(duration(cfg.missLatencyMs), () => {
      // The limit is needed when requests are merged: one lost answer would block the key for good
      send(next, call, merge ? CLIENT_TIMEOUT_MS : Infinity, false, ok => {
        if (ok) store()
        complete(node.id, call, ok)
        if (!merge) return
        const waiters = state.loading.get(call.key) ?? []
        state.loading.delete(call.key)
        for (const waiter of waiters) complete(node.id, waiter, ok)
      })
    })
  }

  // ── Circuit breaker ──────────────────────────────────────────────────────

  function moveBreaker(breaker: Breaker, state: BreakerState) {
    breaker.state = state
    breaker.recent = []
    breaker.era++
  }

  function breakerOf(nodeId: string, dependencyId: string): Breaker {
    const { breakers } = stateOf(nodeId)
    let breaker = breakers.get(dependencyId)
    if (!breaker) {
      breaker = { state: 'closed', recent: [], openUntil: 0, era: 0 }
      breakers.set(dependencyId, breaker)
    }
    return breaker
  }

  // The state shown for a node: the worst breaker of the dependencies it is connected to now
  function worstBreaker(nodeId: string): BreakerState {
    const all = (outgoing.get(nodeId) ?? []).map(e => stateOf(nodeId).breakers.get(e.target)?.state)
    return all.includes('open') ? 'open' : all.includes('half-open') ? 'half-open' : 'closed'
  }

  // Returns null when the call must not be sent, or else the function that reports its result
  function askBreaker(nodeId: string, dependencyId: string, cfg: ServiceConfig): ((ok: boolean) => void) | null {
    const limit = cfg.breakerPct ?? SERVICE_DEFAULTS.breakerPct
    if (limit <= 0) return () => {}
    const breaker = breakerOf(nodeId, dependencyId)
    if (breaker.state === 'half-open') return null  // the trial call is still out
    if (breaker.state === 'open') {
      if (now < breaker.openUntil) return null
      moveBreaker(breaker, 'half-open')
    }

    const { era } = breaker
    const open = () => {
      moveBreaker(breaker, 'open')
      breaker.openUntil = now + (cfg.breakerCooldownMs ?? SERVICE_DEFAULTS.breakerCooldownMs)
    }
    return ok => {
      if (breaker.era !== era) return
      if (breaker.state === 'half-open') {
        if (ok) moveBreaker(breaker, 'closed')
        else open()
        return
      }
      breaker.recent.push(ok)
      if (breaker.recent.length > BREAKER_WINDOW) breaker.recent.shift()
      if (breaker.recent.length < BREAKER_WINDOW) return
      if (breaker.recent.filter(r => !r).length >= (limit / 100) * BREAKER_WINDOW) open()
    }
  }

  // ── Nodes with limited capacity ──────────────────────────────────────────

  function start(node: AppNode, call: Call) {
    const state = stateOf(node.id)
    state.busy++
    const release = (ok: boolean) => {
      state.busy--
      complete(node.id, call, ok)
      drain(node.id)
    }

    const cfg = node.data.config
    if (cfg.nodeType === 'database') after(queryTime(node, cfg, state.busy), () => release(true))
    else if (cfg.nodeType === 'service') serve(node, cfg, call, release)
  }

  function drain(nodeId: string) {
    const node = nodes.get(nodeId)
    if (!node) return
    const state = stateOf(nodeId)
    while (state.busy < capacityOf(node) && state.queueHead < state.queue.length) {
      start(node, state.queue[state.queueHead++])
    }
    if (state.queueHead > 500) {
      state.queue.splice(0, state.queueHead)
      state.queueHead = 0
    }
  }

  function queryTime(node: AppNode, cfg: DatabaseConfig, active: number): number {
    const base = cfg.queryLatencyMs * latencyFactor(node.id)
    return duration(Math.max(base, (active * 1000) / Math.max(1, cfg.maxThroughput)))
  }

  function serve(node: AppNode, cfg: ServiceConfig, call: Call, release: (ok: boolean) => void) {
    after(duration(cfg.latencyMs * latencyFactor(node.id)), () => {
      if (random() < cfg.errorRate / 100) return release(false)
      const dependencies = outgoing.get(node.id) ?? []
      if (dependencies.length === 0) return release(true)

      const state = stateOf(node.id)
      const budget = cfg.retryBudgetPct ?? SERVICE_DEFAULTS.retryBudgetPct
      state.retryTokens = Math.min(RETRY_BUDGET_BURST, state.retryTokens + budget / 100)

      let answered = false
      const finish = (ok: boolean) => {
        if (answered) return
        answered = true
        release(ok)
      }
      const giveUp = () => finish(cfg.onDependencyFailure === 'fallback')

      // One dependency, with its timeout, retries and breaker. Stops retrying once the request is answered.
      // Reports success for a link the service can do without, even when the call failed.
      const callOne = (dependency: AppEdge, reportDone: (ok: boolean) => void) => {
        const onDone = (ok: boolean) => reportDone(ok || dependency.data?.onFailure === 'continue')
        const attempt = (retry: number) => {
          if (answered) return
          const report = askBreaker(node.id, dependency.target, cfg)
          if (!report) return onDone(false)
          send(dependency, call, cfg.timeoutMs ?? SERVICE_DEFAULTS.timeoutMs, retry > 0, ok => {
            report(ok)
            if (ok) return onDone(true)
            if (answered || retry >= (cfg.maxRetries ?? SERVICE_DEFAULTS.maxRetries)) return onDone(false)
            if (budget < 100) {
              if (state.retryTokens < 1) return onDone(false)
              state.retryTokens--
            }
            const wait = (cfg.backoffMs ?? SERVICE_DEFAULTS.backoffMs) * 2 ** retry
            after(wait * (0.5 + random() * 0.5), () => attempt(retry + 1))
          })
        }
        attempt(0)
      }

      if (cfg.callOrder === 'parallel') {
        let waiting = dependencies.length
        for (const dependency of dependencies) {
          callOne(dependency, ok => {
            if (!ok) return giveUp()
            if (--waiting === 0) finish(true)
          })
        }
        return
      }
      const next = (i: number) => {
        if (i === dependencies.length) return finish(true)
        callOne(dependencies[i], ok => (ok ? next(i + 1) : giveUp()))
      }
      next(0)
    })
  }

  // ── Traffic ──────────────────────────────────────────────────────────────

  function scheduleTraffic() {
    const live = new Set<string>()
    for (const node of nodes.values()) {
      if (node.data.nodeType !== 'client') continue
      for (const entry of (node.data.config as ClientConfig).routes ?? []) {
        const key = `${node.id}:${entry.id}`
        live.add(key)
        if (arrivals.get(key)?.rps === entry.rps) continue
        const stream = { rps: entry.rps }
        arrivals.set(key, stream)
        scheduleNext(key, stream, node.id, entry.id)
      }
    }
    for (const key of arrivals.keys()) if (!live.has(key)) arrivals.delete(key)
  }

  function scheduleNext(key: string, stream: { rps: number }, clientId: string, routeId: string) {
    if (stream.rps <= 0) return
    after(exponential(random, 1000 / stream.rps), () => {
      if (arrivals.get(key) !== stream) return  // the rate changed; a newer stream took over
      emit(clientId, routeId)
      scheduleNext(key, stream, clientId, routeId)
    })
  }

  function emit(clientId: string, routeId: string) {
    const entry = (nodes.get(clientId)?.data.config as ClientConfig | undefined)?.routes.find(r => r.id === routeId)
    if (!entry) return
    const startedAt = now
    const settle = (ok: boolean) => {
      const latency = now - startedAt
      stateOf(clientId).finished.push({ at: now, latency, ok })
      if (ok) sim.succeeded++
      else sim.failed++
      const second = Math.floor(now / 1000)
      const bucket = seconds.get(second) ?? { latencies: [], failed: 0 }
      seconds.set(second, bucket)
      if (ok) bucket.latencies.push(latency)
      else bucket.failed++
      options.onResult?.({ startedAt, latency, ok })
    }
    const edge = outgoing.get(clientId)?.[0]
    if (!edge) return settle(false)
    send(edge, { method: entry.method, path: entry.path, key: pickKey(entry) }, CLIENT_TIMEOUT_MS, false, settle)
  }

  // Key 0 is the hot one. Traffic without keys never draws a random number here.
  function pickKey(entry: RouteEntry): number {
    const keys = entry.keys ?? 1
    if (keys <= 1) return 0
    if (random() < (entry.hotKeyPct ?? 0) / 100) return 0
    return Math.floor(random() * keys)
  }

  // ── Public surface ───────────────────────────────────────────────────────

  const sim: Simulation = {
    get now() { return now },
    succeeded: 0,
    failed: 0,

    setGraph(nextNodes, nextEdges) {
      nodes = new Map(nextNodes.map(n => [n.id, n]))
      outgoing = new Map()
      for (const edge of nextEdges) {
        const list = outgoing.get(edge.source)
        if (list) list.push(edge)
        else outgoing.set(edge.source, [edge])
      }
      scheduleTraffic()
      for (const id of nodes.keys()) drain(id)  // a larger pool takes effect at once
    },

    advanceTo(timeMs, maxEvents = Infinity) {
      for (let count = 0; events.peekTime() <= timeMs; count++) {
        if (count >= maxEvents) return false
        const event = events.pop()!
        now = event.at
        event.run()
      }
      now = Math.max(now, timeMs)
      return true
    },

    metrics() {
      const result = new Map<string, NodeMetrics>()
      const since = now - METRICS_WINDOW_MS
      for (const node of nodes.values()) {
        const state = stateOf(node.id)
        state.finished = state.finished.filter(f => f.at > since)
        const count = state.finished.length
        const cfg = node.data.config
        state.lookups = state.lookups.filter(l => l.at > since)
        result.set(node.id, {
          throughput: Math.round(count / (Math.min(METRICS_WINDOW_MS, Math.max(now, 1)) / 1000)),
          errorRate: count > 0 ? (state.finished.filter(f => !f.ok).length / count) * 100 : 0,
          p99Latency: Math.round(percentile(state.finished.map(f => f.latency), 0.99)),
          queueDepth: state.queue.length - state.queueHead,
          busy: state.busy,
          capacity: capacityOf(node),
          ...(cfg.nodeType === 'cache' && cfg.ttlMs && state.lookups.length > 0
            && { hitRate: (100 * state.lookups.filter(l => l.hit).length) / state.lookups.length }),
          ...(cfg.nodeType === 'service' && (cfg.breakerPct ?? 0) > 0 && { breaker: worstBreaker(node.id) }),
        })
      }
      return result
    },

    history() {
      const points: HistoryPoint[] = []
      const current = Math.floor(now / 1000)  // still filling, so not reported yet
      for (const second of seconds.keys()) if (second < current - 60) seconds.delete(second)
      for (let second = Math.max(0, current - 60); second < current; second++) {
        const bucket = seconds.get(second)
        points.push({
          second,
          succeeded: bucket?.latencies.length ?? 0,
          failed: bucket?.failed ?? 0,
          p99Latency: bucket && bucket.latencies.length > 0 ? percentile(bucket.latencies, 0.99) : null,
        })
      }
      return points
    },
  }

  sim.setGraph(options.nodes, options.edges)
  return sim
}
