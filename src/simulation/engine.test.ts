import { describe, expect, test } from 'vitest'
import { createSimulation, percentile, type RequestResult } from './engine'
import { node, edge } from '../drills/graph'
import type { ServiceConfig } from '../types'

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

test('percentile uses the nearest rank', () => {
  const values = Array.from({ length: 100 }, (_, i) => i + 1)
  expect(percentile(values, 0.99)).toBe(99)
  expect(percentile([5], 0.99)).toBe(5)
  expect(percentile([], 0.99)).toBe(0)
})
