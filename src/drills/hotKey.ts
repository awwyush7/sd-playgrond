import type { Drill } from './types'
import { node, edge } from './graph'
import type { NodeConfig } from '../types'

const shard: NodeConfig = { nodeType: 'database', queryLatencyMs: 40, connectionPoolSize: 6, maxThroughput: 120 }
const SHARDS = ['shard-1', 'shard-2', 'shard-3', 'shard-4']

export const hotKey: Drill = {
  id: 'quiet-shards',
  title: 'Three quiet servers',
  concept: 'Hot keys',
  level: 'Medium',
  minutes: 5,
  summary: 'Three of the four databases are almost idle. The site still cannot keep up.',
  alert: 'Since this morning, when one post went viral, most posts take seconds to open or do not open at all. The database team says the four shards together can answer 480 reads a second. Readers only ask for 300, so they see no reason to add more.',
  context: [
    'Readers open 300 posts a second.',
    'Each post is stored on one shard, chosen by the ID of the post.',
    'One shard can answer about 120 reads a second.',
  ],
  graph: {
    nodes: [
      node('client', 'Readers', 0, 255, { nodeType: 'client', routes: [{ id: 'post', method: 'GET', path: '/posts', rps: 300, keys: 1000, hotKeyPct: 60 }] }),
      node('api', 'Posts API', 260, 255, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 2000, timeoutMs: 3000, maxRetries: 0, backoffMs: 50 }),
      node('router', 'Shard Router', 520, 255, { nodeType: 'load-balancer', algorithm: 'key-hash', copiesPerKey: 1 }),
      ...SHARDS.map((id, i) => node(id, `Shard ${i + 1}`, 810, i * 170, shard)),
    ],
    edges: [edge('client', 'api'), edge('api', 'router'), ...SHARDS.map(id => edge('router', id))],
  },
  disturbances: [],
  liveFromMs: 40_000,
  knobs: [
    { kind: 'number', id: 'copies', nodeIds: ['router'], field: 'copiesPerKey', where: 'Shard Router', label: 'Shards that hold a copy of each post', initial: 1, min: 1, max: 4, step: 1 },
    { kind: 'number', id: 'pool', nodeIds: SHARDS, field: 'connectionPoolSize', where: 'Each shard', label: 'Connection pool', initial: 6, min: 2, max: 40, step: 2 },
    { kind: 'number', id: 'timeout', nodeIds: ['api'], field: 'timeoutMs', where: 'Posts API', label: 'Shard timeout', initial: 3000, min: 200, max: 5000, step: 200, unit: 'ms' },
    { kind: 'number', id: 'retries', nodeIds: ['api'], field: 'maxRetries', where: 'Posts API', label: 'Retries', initial: 0, min: 0, max: 3, step: 1 },
  ],
  goal: { minSuccessPct: 99.5, maxP99Ms: 300, fromMs: 20_000, untilMs: 60_000, text: '99.5% of reads succeed, with p99 latency under 300ms.' },
  fix: { copies: 3 },
  hints: [
    'Compare the traffic of the four shards. Why is it so uneven?',
    'All reads of the viral post go to one shard. Count how many reads each shard would get if two, three or four shards had a copy.',
  ],
  wrongTurns: [
    {
      tried: 'Only a shorter timeout', result: 'Readers of the viral post get an error sooner. Shard 1 still does the work that they gave up on.',
      when: { timeout: 'down', retries: 0, copies: 1 }, example: { timeout: 200 }, failsOn: ['success'],
    },
    {
      tried: 'A longer timeout', result: 'Shard 1 gets about 210 reads a second and can answer 120. Its line keeps growing, so waiting longer does not help.',
      when: { timeout: 'up', copies: 1 }, example: { timeout: 5000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A smaller connection pool', result: 'With fewer connections, Shard 1 can answer even less than 120 reads a second.',
      when: { pool: 'down', copies: [1, 2] }, example: { pool: 2 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'Enough copies, with a small pool', result: 'The reads are spread out now, but one connection answers only about 25 reads a second, so each shard needs more of them.',
      when: { pool: 'down', copies: [3, 4] }, example: { copies: 3, pool: 2 }, failsOn: ['success', 'latency'],
    },
  ],
  debrief: {
    cause: 'About 60% of the reads are for one post, and that post is stored on Shard 1. So Shard 1 gets about 210 reads a second and can answer 120. The other three get about 30 each. The total looks fine, which is why the database team saw no problem. More shards would not help, because the viral post would still be on one of them. This is called a hot key.',
    fix: 'Store a copy of each post on several shards and spread the reads over them. With 3 copies, the busiest shard gets about 90 reads a second, which leaves room for bursts. The price is that every change to a post has to be written 3 times.',
    traps: [
      {
        tried: '2 copies', result: 'The two busiest shards get about 120 reads a second each, which is exactly their limit. Every burst still builds a line.',
        when: { copies: 2 }, example: { copies: 2 }, failsOn: ['latency'],
      },
      {
        tried: 'A bigger connection pool', result: 'Shard 1 already does all the work it can. More connections only make each query slower.',
        when: { pool: 'up', copies: [1, 2] }, example: { pool: 40 }, failsOn: ['success', 'latency'],
      },
      {
        tried: 'A short timeout with retries', result: 'A retry asks for the same post, so it goes back to the same shard and adds to its load.',
        when: { retries: 'up', copies: 1 }, example: { timeout: 200, retries: 3 }, failsOn: ['success', 'latency'],
      },
    ],
    reading: { title: 'Best practices for partition keys, Amazon DynamoDB docs', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html' },
  },
}
