import type { Drill } from './types'
import { node, edge } from './graph'

export const connectionPool: Drill = {
  id: 'slow-orders',
  title: 'The query is fast, the page is slow',
  concept: 'Connection pools',
  level: 'Warm-up',
  minutes: 3,
  summary: 'Every query takes 40ms, but customers wait for seconds.',
  alert: 'Order history is taking several seconds to load. The database team says every query still finishes in about 40ms and nothing was deployed today.',
  context: [
    'Traffic grew slowly to 80 requests a second.',
    'Each request runs one query that takes about 40ms.',
    'Other teams share this database, so you may use at most 8 connections.',
  ],
  graph: {
    nodes: [
      node('client', 'Customers', 0, 120, { nodeType: 'client', routes: [{ id: 'orders', method: 'GET', path: '/orders', rps: 80 }] }),
      node('gateway', 'API Gateway', 290, 120, { nodeType: 'gateway', rules: [{ id: 'orders', method: 'GET', pathPrefix: '/orders', targetNodeId: 'orders' }] }),
      node('orders', 'Orders API', 580, 120, { nodeType: 'service', latencyMs: 10, errorRate: 0, workers: 100, timeoutMs: 5000, maxRetries: 0 }),
      node('db', 'Orders DB', 870, 120, { nodeType: 'database', queryLatencyMs: 40, connectionPoolSize: 3, maxThroughput: 500 }),
    ],
    edges: [edge('client', 'gateway'), edge('gateway', 'orders'), edge('orders', 'db')],
  },
  disturbances: [],
  liveFromMs: 40_000,
  knobs: [
    { kind: 'number', id: 'workers', nodeIds: ['orders'], field: 'workers', where: 'Orders API', label: 'Workers', initial: 100, min: 50, max: 400, step: 50 },
    { kind: 'number', id: 'timeout', nodeIds: ['orders'], field: 'timeoutMs', where: 'Orders API', label: 'Database timeout', initial: 5000, min: 100, max: 10000, step: 100, unit: 'ms' },
    { kind: 'number', id: 'pool', nodeIds: ['db'], field: 'connectionPoolSize', where: 'Orders DB', label: 'Connection pool', initial: 3, min: 1, max: 8, step: 1 },
  ],
  goal: { minSuccessPct: 99.5, maxP99Ms: 150, fromMs: 20_000, untilMs: 60_000, text: '99.5% of requests succeed, with p99 latency under 150ms.' },
  fix: { pool: 6 },
  hints: [
    'Compare the 40ms query time with the p99 on the Orders DB. Where is the rest of the time going?',
    'One connection can run 1000 / 40 = 25 queries a second. How many do 3 connections give you, and how many requests arrive?',
  ],
  debrief: {
    cause: 'Three connections at 40ms each can finish 75 queries a second, but 80 arrive. The other 5 wait in line, and the line gets longer every second. The query itself never became slow, which is why the database team saw nothing wrong. The time was spent waiting for a connection.',
    fix: 'Little’s law gives the average number of busy connections: 80 requests a second × 0.04 seconds = 3.2. Traffic comes in bunches, so a pool that only covers the average still builds a line. You need some spare connections above 3.2.',
    traps: [
      { tried: 'More workers', result: 'More requests can now wait at the same time, but the database finishes no more of them.' },
      { tried: 'A shorter timeout', result: 'Users get an error sooner. The abandoned queries still take their turn on a connection.' },
      { tried: '4 connections', result: 'This covers the average, but the bursts still queue and p99 stays above the goal.' },
    ],
    reading: { title: 'About Pool Sizing, from the HikariCP wiki', url: 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing' },
  },
}
