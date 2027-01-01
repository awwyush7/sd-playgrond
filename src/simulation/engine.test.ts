import { describe, expect, test } from 'vitest'
import { createSimulation, percentile, type RequestResult } from './engine'
import { node, edge } from '../drills/graph'
import type { CacheConfig, ServiceConfig } from '../types'

const graph = (rps: number, pool: number, service: Partial<ServiceConfig> = {}, maxThroughput = 10_000) => ({
  nodes: [
    node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps }] }),
    node('api', 'API', 0, 0, { nodeType: 'service', latencyMs: 1, errorRate: 0, ...service }),
    node('db', 'DB', 0, 0, { nodeType: 'database', queryLatencyMs: 40, connectionPoolSize: pool, maxThroughput }),
  ],
  edges: [edge('client', 'api'), edge('api', 'db')],
})

function run(g: ReturnType<typeof graph>, ms: number, seed = 1) {
  const results: RequestResult[] = []
  const sim = createSimulation({ ...g, seed, onResult: r => results.push(r) })
  sim.advanceTo(ms)
  return { sim, results }
}

// Queries finished per second, averaged over a minute of the 2-second metric windows
function databaseRate(g: ReturnType<typeof graph>) {
  const sim = createSimulation(g)
  let total = 0
  for (let i = 1; i <= 30; i++) {
    sim.advanceTo(i * 2000)
    total += sim.metrics().get('db')!.throughput
  }
  return { sim, rate: total / 30 }
}

describe('engine', () => {
  test('the same seed gives the same results', () => {
    const g = graph(50, 5)
    expect(run(g, 10_000, 7).results).toEqual(run(g, 10_000, 7).results)
    expect(run(g, 10_000, 8).results).not.toEqual(run(g, 10_000, 7).results)
  })

  test('step size does not change the results', () => {
    const g = graph(50, 5)
    const results: RequestResult[] = []
    const sim = createSimulation({ ...g, seed: 7, onResult: r => results.push(r) })
    for (let t = 100; t <= 10_000; t += 100) sim.advanceTo(t)
    expect(results).toEqual(run(g, 10_000, 7).results)
  })

  test('a pool never finishes more than pool / query time', () => {
    const { sim, rate } = databaseRate(graph(200, 3))
    expect(rate).toBeGreaterThan(70)
    expect(rate).toBeLessThan(80)
    expect(sim.metrics().get('db')).toMatchObject({ busy: 3, capacity: 3 })
  })

  test('with spare capacity, busy connections follow Little’s law', () => {
    const sim = createSimulation({ ...graph(100, 50), seed: 3 })
    let busy = 0
    for (let i = 1; i <= 2000; i++) {
      sim.advanceTo(i * 50)
      busy += sim.metrics().get('db')!.busy
    }
    expect(busy / 2000).toBeCloseTo(100 * 0.04, 0)
  })

  test('connections past maxThroughput do not add throughput', () => {
    const { rate } = databaseRate(graph(300, 100, {}, 100))
    expect(rate).toBeGreaterThan(90)
    expect(rate).toBeLessThan(110)
  })

  test('a timed-out call still occupies the database', () => {
    const { sim, results } = run(graph(20, 5, { timeoutMs: 5 }), 10_000)
    expect(results.every(r => !r.ok)).toBe(true)
    expect(sim.metrics().get('db')!.throughput).toBeGreaterThan(10)
  })

  test('a slow dependency uses up the workers', () => {
    const { sim } = run(graph(200, 3, { workers: 20 }), 20_000)
    expect(sim.metrics().get('api')!.busy).toBe(20)
    expect(sim.metrics().get('api')!.queueDepth).toBeGreaterThan(0)
  })

  test('a larger pool clears the queue while running', () => {
    const { sim } = run(graph(100, 2), 20_000)
    expect(sim.metrics().get('db')!.queueDepth).toBeGreaterThan(50)
    const fixed = graph(100, 20)
    sim.setGraph(fixed.nodes, fixed.edges)
    sim.advanceTo(40_000)
    expect(sim.metrics().get('db')!.queueDepth).toBe(0)
  })
})

describe('queue limit', () => {
  const overloaded = (queueLimit?: number) => ({
    nodes: [
      node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 130 }] }),
      node('api', 'API', 0, 0, { nodeType: 'service', latencyMs: 200, errorRate: 0, workers: 20, queueLimit }),
    ],
    edges: [edge('client', 'api')],
  })

  test('requests beyond the limit are refused at once', () => {
    const { sim, results } = run(overloaded(10), 60_000)
    expect(sim.metrics().get('api')!.queueDepth).toBeLessThanOrEqual(10)
    expect(results.filter(r => !r.ok).every(r => r.latency === 0)).toBe(true)
  })

  test('a short line serves more people than a long one under overload', () => {
    const served = (limit?: number) => run(overloaded(limit), 90_000).results.filter(r => r.ok && r.startedAt > 45_000).length
    expect(served(20)).toBeGreaterThan(3 * served())
  })
})

describe('circuit breaker', () => {
  const broken = (service: Partial<ServiceConfig>, untilMs = Infinity) => ({
    nodes: [
      node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 50 }] }),
      node('api', 'API', 0, 0, { nodeType: 'service', latencyMs: 1, errorRate: 0, timeoutMs: 500, ...service }),
      node('dep', 'Dependency', 0, 0, { nodeType: 'service', latencyMs: 10, errorRate: 0 }),
    ],
    edges: [edge('client', 'api'), edge('api', 'dep')],
    disturbances: [{ nodeId: 'dep', fromMs: 0, untilMs, latencyFactor: 1000 }],
  })
  const hops = (g: ReturnType<typeof broken>, ms: number) => {
    let sent = 0
    const sim = createSimulation({ ...g, seed: 1, onHop: h => { if (h.targetNodeId === 'dep') sent++ } })
    sim.advanceTo(ms)
    return { sim, sent }
  }

  test('stops calling a dependency that keeps failing', () => {
    const off = hops(broken({}), 20_000)
    const on = hops(broken({ breakerPct: 50 }), 20_000)
    expect(off.sent).toBeGreaterThan(900)
    expect(on.sent).toBeLessThan(100)
    expect(on.sim.metrics().get('api')!.breaker).toBe('open')
    expect(off.sim.metrics().get('api')!.breaker).toBeUndefined()
  })

  test('sends one trial call after each cooldown while the dependency is still broken', () => {
    const g = broken({ breakerPct: 50, breakerCooldownMs: 2000 })
    expect(hops(g, 20_000).sent - hops(g, 10_000).sent).toBeLessThanOrEqual(5)
    expect(hops(g, 20_000).sent - hops(g, 10_000).sent).toBeGreaterThanOrEqual(3)
  })

  test('closes again once the dependency recovers', () => {
    const { sim } = hops(broken({ breakerPct: 50, breakerCooldownMs: 1000 }, 10_000), 20_000)
    expect(sim.metrics().get('api')!.breaker).toBe('closed')
    expect(sim.metrics().get('dep')!.throughput).toBeGreaterThan(30)
  })

  test('a fallback answers without the dependency, an error does not', () => {
    const late = (service: Partial<ServiceConfig>) => {
      const results: RequestResult[] = []
      createSimulation({ ...broken({ breakerPct: 50, ...service }), seed: 1, onResult: r => results.push(r) }).advanceTo(20_000)
      return results.filter(r => r.startedAt > 5000)
    }
    expect(late({ onDependencyFailure: 'fallback' }).every(r => r.ok)).toBe(true)
    expect(late({}).every(r => !r.ok)).toBe(true)
  })
})

describe('cache with a TTL', () => {
  const cached = (cache: Partial<CacheConfig>, keys = 1) => ({
    nodes: [
      node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 200, keys }] }),
      node('cache', 'Cache', 0, 0, { nodeType: 'cache', hitRate: 0, hitLatencyMs: 1, missLatencyMs: 1, ttlMs: 5000, ...cache }),
      node('db', 'DB', 0, 0, { nodeType: 'database', queryLatencyMs: 200, connectionPoolSize: 500, maxThroughput: 100_000 }),
    ],
    edges: [edge('client', 'cache'), edge('cache', 'db')],
  })
  const queries = (g: ReturnType<typeof cached>, ms: number) => {
    let sent = 0
    const results: RequestResult[] = []
    createSimulation({ ...g, seed: 2, onHop: h => { if (h.targetNodeId === 'db') sent++ }, onResult: r => results.push(r) }).advanceTo(ms)
    return { sent, results }
  }

  test('every request during a miss reaches the database', () => {
    const { sent } = queries(cached({}), 20_000)
    expect(sent).toBeGreaterThan(50)   // about 4 expiries, each with dozens of requests at once
    expect(sent).toBeLessThan(400)     // and none while the entry is fresh
  })

  test('merging sends one query per expiry, and everyone still gets an answer', () => {
    const { sent, results } = queries(cached({ coalesce: 'on' }), 20_000)
    expect(sent).toBeLessThanOrEqual(4)
    expect(results.every(r => r.ok)).toBe(true)
    expect(results.length).toBeGreaterThan(3500)
  })

  test('the entry expires one TTL after it was first stored, however many queries were running', () => {
    const fills: number[] = []
    const g = cached({ ttlMs: 5000 })
    const sim = createSimulation({ ...g, seed: 2, onHop: h => { if (h.targetNodeId === 'db') fills.push(Math.floor(sim.now / 1000)) } })
    sim.advanceTo(40_000)
    const starts = [...new Set(fills)].filter((s, i, all) => i === 0 || s > all[i - 1] + 1)
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeLessThanOrEqual(6)
    expect(starts.length).toBeGreaterThanOrEqual(7)
  })

  test('a cache with nothing behind it stores what it was asked for', () => {
    const g = cached({})
    const sim = createSimulation({ nodes: g.nodes.slice(0, 2), edges: g.edges.slice(0, 1), seed: 1 })
    sim.advanceTo(3000)
    expect(sim.metrics().get('cache')!.hitRate).toBe(100)
  })

  test('each key expires on its own', () => {
    expect(queries(cached({ coalesce: 'on', ttlMs: 60_000 }, 50), 20_000).sent).toBe(50)
  })

  test('a lost answer does not block a merged key forever', () => {
    const g = { ...cached({ coalesce: 'on' }), disturbances: [{ nodeId: 'db', fromMs: 0, untilMs: 1000, latencyFactor: 1, lostPct: 100 }] }
    const { results } = queries(g, 30_000)
    expect(results.filter(r => r.startedAt > 15_000).every(r => r.ok)).toBe(true)
  })
})

describe('key-hash routing', () => {
  const sharded = (hotKeyPct: number, copiesPerKey?: number) => ({
    nodes: [
      node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 200, keys: 1000, hotKeyPct }] }),
      node('lb', 'Router', 0, 0, { nodeType: 'load-balancer', algorithm: 'key-hash', copiesPerKey }),
      ...['a', 'b', 'c', 'd'].map(id => node(id, id, 0, 0, { nodeType: 'service', latencyMs: 1, errorRate: 0 })),
    ],
    edges: [edge('client', 'lb'), ...['a', 'b', 'c', 'd'].map(id => edge('lb', id))],
  })
  const share = (g: ReturnType<typeof sharded>) => {
    const counts: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 }
    createSimulation({ ...g, seed: 1, onHop: h => { if (h.targetNodeId in counts) counts[h.targetNodeId]++ } }).advanceTo(30_000)
    const total = Object.values(counts).reduce((a, b) => a + b)
    return Object.values(counts).map(c => c / total)
  }

  test('many equal keys spread evenly', () => {
    for (const part of share(sharded(0))) expect(part).toBeCloseTo(0.25, 1)
  })

  test('a hot key lands on one target', () => {
    const [a, b] = share(sharded(60))
    expect(a).toBeCloseTo(0.7, 1)
    expect(b).toBeCloseTo(0.1, 1)
  })

  test('copies share the hot key between targets', () => {
    for (const part of share(sharded(60, 4))) expect(part).toBeCloseTo(0.25, 1)
  })

  test('copies get equal shares when their number does not divide the number of targets', () => {
    const [a, b, c, d] = share(sharded(100, 3))
    for (const part of [a, b, c]) expect(part).toBeCloseTo(1 / 3, 2)
    expect(d).toBe(0)
  })
})

test('a balancer does not hold a lost call against a target forever', () => {
  const g = {
    nodes: [
      node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 100 }] }),
      node('lb', 'LB', 0, 0, { nodeType: 'load-balancer', algorithm: 'least-connections' }),
      ...['a', 'b'].map(id => node(id, id, 0, 0, { nodeType: 'service', latencyMs: 20, errorRate: 0 })),
    ],
    edges: [edge('client', 'lb'), edge('lb', 'a'), edge('lb', 'b')],
    disturbances: [{ nodeId: 'b', fromMs: 0, untilMs: 5000, latencyFactor: 1, lostPct: 100 }],
  }
  const sim = createSimulation({ ...g, seed: 1 })
  sim.advanceTo(30_000)
  expect(sim.metrics().get('b')!.throughput).toBeGreaterThan(30)
})

test('advanceTo stops at the limit on events, and can go on afterwards', () => {
  const sim = createSimulation(graph(100, 5))
  expect(sim.advanceTo(10_000, 50)).toBe(false)
  expect(sim.now).toBeLessThan(10_000)
  expect(sim.advanceTo(10_000)).toBe(true)
  expect(sim.now).toBe(10_000)
})

test('a lost call is only noticed when the caller times out', () => {
  const g = { ...graph(50, 50, { timeoutMs: 300 }), disturbances: [{ nodeId: 'db', fromMs: 0, untilMs: Infinity, latencyFactor: 1, lostPct: 10 }] }
  const results: RequestResult[] = []
  createSimulation({ ...g, seed: 1, onResult: r => results.push(r) }).advanceTo(60_000)
  const failed = results.filter(r => !r.ok)
  expect(failed.length / results.length).toBeCloseTo(0.1, 1)
  expect(failed.every(r => r.latency >= 300)).toBe(true)
})

test('percentile uses the nearest rank', () => {
  const values = Array.from({ length: 100 }, (_, i) => i + 1)
  expect(percentile(values, 0.99)).toBe(99)
  expect(percentile([5], 0.99)).toBe(5)
  expect(percentile([], 0.99)).toBe(0)
})

describe('network delay on an edge', () => {
  // The same graph with a one-way delay on the link from the API to the database
  const delayed = (delayMs: number, service: Partial<ServiceConfig> = {}) => {
    const g = graph(50, 50, service)
    return { ...g, edges: [g.edges[0], { ...g.edges[1], data: { delayMs } }] }
  }
  const mean = (results: RequestResult[]) => results.reduce((sum, r) => sum + r.latency, 0) / results.length

  test('no delay replays exactly like a link without one', () => {
    expect(run(delayed(0), 20_000).results).toEqual(run(graph(50, 50), 20_000).results)
  })

  test('is paid on the way there and on the way back', () => {
    const plain = mean(run(graph(50, 50), 60_000).results)
    const slow = mean(run(delayed(30), 60_000).results)
    expect(slow - plain).toBeGreaterThan(55)
    expect(slow - plain).toBeLessThan(65)
  })

  test('counts against the timeout of the caller', () => {
    // 40ms query plus 2 x 40ms on the wire, against a 100ms timeout
    const { results } = run(delayed(40, { timeoutMs: 100 }), 30_000)
    expect(results.filter(r => !r.ok).length / results.length).toBeGreaterThan(0.9)
    const { results: near } = run(graph(50, 50, { timeoutMs: 100 }), 30_000)
    expect(near.filter(r => !r.ok).length / near.length).toBeLessThan(0.05)
  })

  test('is not counted in the time of the node at the far end', () => {
    const plain = run(graph(50, 50), 30_000).sim.metrics().get('db')!.p99Latency
    const slow = run(delayed(100), 30_000).sim.metrics().get('db')!.p99Latency
    expect(Math.abs(slow - plain)).toBeLessThan(20)
  })

  test('holds a worker of the caller while the call is on the wire', () => {
    // 8 workers, each busy for about 1 + 40 + 2 x 50 ms: about 57 calls a second at most
    const { results } = run(delayed(50, { workers: 8, queueLimit: 0 }), 30_000)
    expect(results.filter(r => !r.ok).length).toBeGreaterThan(0)
    const { results: near } = run(graph(50, 50, { workers: 8, queueLimit: 0 }), 30_000)
    expect(near.filter(r => !r.ok).length).toBeLessThan(results.filter(r => !r.ok).length)
  })

  test('the same seed gives the same results', () => {
    expect(run(delayed(25), 20_000, 3).results).toEqual(run(delayed(25), 20_000, 3).results)
  })
})

describe('a service with two dependencies', () => {
  // The API calls Users (about 30ms) and Orders (about 50ms) for every request
  const twoDeps = (service: Partial<ServiceConfig> = {}, disturbances: Array<{ nodeId: string; fromMs: number; untilMs: number; latencyFactor: number; lostPct?: number }> = []) => ({
    nodes: [
      node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 50 }] }),
      node('api', 'API', 0, 0, { nodeType: 'service', latencyMs: 1, errorRate: 0, timeoutMs: 1000, ...service }),
      node('users', 'Users', 0, 0, { nodeType: 'service', latencyMs: 30, errorRate: 0 }),
      node('orders', 'Orders', 0, 0, { nodeType: 'service', latencyMs: 50, errorRate: 0 }),
    ],
    edges: [edge('client', 'api'), edge('api', 'users'), edge('api', 'orders')],
    disturbances,
  })
  const runWithHops = (g: ReturnType<typeof twoDeps>, ms: number) => {
    const sent = { users: 0, orders: 0 }
    const results: RequestResult[] = []
    const sim = createSimulation({
      ...g, seed: 1, onResult: r => results.push(r),
      onHop: h => { if (h.targetNodeId === 'users' || h.targetNodeId === 'orders') sent[h.targetNodeId]++ },
    })
    sim.advanceTo(ms)
    return { sim, sent, results }
  }
  const mean = (results: RequestResult[]) => results.reduce((sum, r) => sum + r.latency, 0) / results.length

  test('calls both for every request', () => {
    const { sent, results } = runWithHops(twoDeps(), 30_000)
    expect(results.every(r => r.ok)).toBe(true)
    expect(sent.users).toBeGreaterThan(1300)
    expect(Math.abs(sent.users - sent.orders)).toBeLessThan(10)
  })

  test('one after another takes the sum of both, all at once takes the slower one', () => {
    const inTurn = mean(runWithHops(twoDeps(), 60_000).results)
    const together = mean(runWithHops(twoDeps({ callOrder: 'parallel' }), 60_000).results)
    expect(inTurn).toBeGreaterThan(80)
    expect(inTurn).toBeLessThan(95)
    // The slower of two varying times: a little more than Orders alone
    expect(together).toBeGreaterThan(50)
    expect(together).toBeLessThan(65)
    expect(inTurn - together).toBeGreaterThan(25)
  })

  test('one after another does not call the second when the first fails', () => {
    const { sent, results } = runWithHops(twoDeps({}, [{ nodeId: 'users', fromMs: 0, untilMs: Infinity, latencyFactor: 1, lostPct: 100 }]), 20_000)
    expect(results.every(r => !r.ok)).toBe(true)
    expect(sent.orders).toBe(0)
  })

  test('all at once answers as soon as one fails, and does not retry the others after that', () => {
    const g = twoDeps({ callOrder: 'parallel', timeoutMs: 100, maxRetries: 2, backoffMs: 10 }, [{ nodeId: 'users', fromMs: 0, untilMs: Infinity, latencyFactor: 1, lostPct: 100 }])
    const { sent, results } = runWithHops(g, 20_000)
    expect(results.every(r => !r.ok)).toBe(true)
    // Users is tried three times (about 330ms); Orders answers first time, so it is sent once per request
    expect(sent.orders / sent.users).toBeCloseTo(1 / 3, 1)
    expect(mean(results)).toBeGreaterThan(300)
  })

  test('a fallback answers without the one that failed', () => {
    const g = twoDeps({ onDependencyFailure: 'fallback' }, [{ nodeId: 'users', fromMs: 0, untilMs: Infinity, latencyFactor: 1, lostPct: 100 }])
    expect(runWithHops(g, 20_000).results.every(r => r.ok)).toBe(true)
  })

  test('each dependency has its own circuit breaker', () => {
    const g = twoDeps({ breakerPct: 50, timeoutMs: 200, onDependencyFailure: 'fallback' },
      [{ nodeId: 'orders', fromMs: 0, untilMs: Infinity, latencyFactor: 1000 }])
    const { sim, sent } = runWithHops(g, 20_000)
    expect(sent.orders).toBeLessThan(100)     // its breaker opened
    expect(sent.users).toBeGreaterThan(900)   // the breaker for Users is still closed
    expect(sim.metrics().get('api')!.breaker).toBe('open')
  })

  test('a dependency that is no longer connected does not keep the breaker open', () => {
    const g = twoDeps({ breakerPct: 50, timeoutMs: 200 }, [{ nodeId: 'orders', fromMs: 0, untilMs: Infinity, latencyFactor: 1000 }])
    const sim = createSimulation({ ...g, seed: 1 })
    sim.advanceTo(20_000)
    expect(sim.metrics().get('api')!.breaker).toBe('open')
    sim.setGraph(g.nodes, g.edges.filter(e => e.target !== 'orders'))
    sim.advanceTo(25_000)
    expect(sim.metrics().get('api')!.breaker).toBe('closed')
  })

  test('one dependency behaves exactly as before', () => {
    const g = graph(50, 5)
    const a = run(g, 20_000).results
    const b = run({ ...g, nodes: g.nodes.map(n => n.id === 'api' ? { ...n, data: { ...n.data, config: { ...n.data.config, callOrder: 'parallel' } } } : n) } as typeof g, 20_000).results
    expect(b).toEqual(a)
  })
})

describe('a link the service can do without', () => {
  const page = (callOrder: 'sequential' | 'parallel', onFailure?: 'error' | 'continue') => ({
    nodes: [
      node('client', 'Client', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 50 }] }),
      node('api', 'API', 0, 0, { nodeType: 'service', latencyMs: 1, errorRate: 0, timeoutMs: 200, callOrder }),
      node('extra', 'Extra', 0, 0, { nodeType: 'service', latencyMs: 10, errorRate: 0 }),
      node('core', 'Core', 0, 0, { nodeType: 'service', latencyMs: 20, errorRate: 0 }),
    ],
    edges: [edge('client', 'api'), { ...edge('api', 'extra'), ...(onFailure && { data: { onFailure } }) }, edge('api', 'core')],
  })
  const down = (nodeId: string) => [{ nodeId, fromMs: 0, untilMs: Infinity, latencyFactor: 1, lostPct: 100 }]
  const outcome = (g: ReturnType<typeof page>, disturbances: ReturnType<typeof down>) => {
    let core = 0
    const results: RequestResult[] = []
    createSimulation({ ...g, disturbances, seed: 1, onResult: r => results.push(r), onHop: h => { if (h.targetNodeId === 'core') core++ } }).advanceTo(20_000)
    return { okPct: (100 * results.filter(r => r.ok).length) / results.length, core, results }
  }

  test.each(['sequential', 'parallel'] as const)('%s: when it fails, the request goes on without it', order => {
    expect(outcome(page(order), down('extra')).okPct).toBe(0)
    const carryOn = outcome(page(order, 'continue'), down('extra'))
    expect(carryOn.okPct).toBe(100)
    expect(carryOn.core).toBeGreaterThan(900)   // the next call is still made
  })

  test('a link that must work still fails the request', () => {
    expect(outcome(page('parallel', 'continue'), down('core')).okPct).toBe(0)
  })

  test('the caller still waits for it until its timeout', () => {
    const { results } = outcome(page('parallel', 'continue'), down('extra'))
    expect(Math.min(...results.map(r => r.latency))).toBeGreaterThanOrEqual(200)
  })
})
