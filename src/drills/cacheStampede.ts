import type { Drill } from './types'
import { node, edge } from './graph'

export const cacheStampede: Drill = {
  id: 'every-ten-seconds',
  title: 'Every ten seconds',
  concept: 'Cache stampede',
  level: 'Medium',
  minutes: 5,
  summary: 'The home page is fast, then it freezes, then it is fast again.',
  alert: 'The home page freezes for a moment about every ten seconds, then works again. The database graph shows a sharp spike each time. Nothing was deployed today.',
  context: [
    'The home page is loaded 500 times a second.',
    'The cache holds the finished page for 10 seconds. When it is missing, the database needs about 300ms to build it, and it can build 20 pages a second.',
    'Prices on the page may be at most 20 seconds old.',
  ],
  graph: {
    nodes: [
      node('client', 'Visitors', 0, 120, { nodeType: 'client', routes: [{ id: 'home', method: 'GET', path: '/home', rps: 500 }] }),
      node('web', 'Home API', 270, 120, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 2000, timeoutMs: 1500, maxRetries: 0 }),
      node('cache', 'Page Cache', 550, 120, { nodeType: 'cache', hitRate: 0, hitLatencyMs: 2, missLatencyMs: 2, ttlMs: 10_000, coalesce: 'off' }),
      node('db', 'Products DB', 820, 120, { nodeType: 'database', queryLatencyMs: 300, connectionPoolSize: 20, maxThroughput: 20 }),
    ],
    edges: [edge('client', 'web'), edge('web', 'cache'), edge('cache', 'db')],
  },
  disturbances: [],
  liveFromMs: 38_000,
  knobs: [
    { kind: 'number', id: 'ttl', nodeIds: ['cache'], field: 'ttlMs', where: 'Page Cache', label: 'Keep the page for', initial: 10_000, min: 5000, max: 20_000, step: 5000, unit: 'ms' },
    { kind: 'choice', id: 'coalesce', nodeIds: ['cache'], field: 'coalesce', where: 'Page Cache', label: 'When many requests miss at once', initial: 'off', options: [{ value: 'off', label: 'Send all of them to the database' }, { value: 'on', label: 'Send one, the others wait for it' }] },
    { kind: 'number', id: 'pool', nodeIds: ['db'], field: 'connectionPoolSize', where: 'Products DB', label: 'Connection pool', initial: 20, min: 10, max: 100, step: 10 },
    { kind: 'number', id: 'timeout', nodeIds: ['web'], field: 'timeoutMs', where: 'Home API', label: 'Cache timeout', initial: 1500, min: 500, max: 2000, step: 250, unit: 'ms' },
  ],
  goal: { minSuccessPct: 99.9, maxP99Ms: 600, fromMs: 15_000, untilMs: 75_000, text: '99.9% of page loads succeed, with p99 latency under 600ms.' },
  fix: { coalesce: 'on' },
  hints: [
    'Watch the Products DB for ten seconds. How many queries does it get while the cache is working, and how many right after the page expires?',
    'Every visitor wants the same page. How many times does the database need to build it?',
  ],
  wrongTurns: [
    {
      tried: 'Keep the page for a shorter time', result: 'The freeze now comes more often, and it is just as bad each time.',
      when: { ttl: 'down', coalesce: 'off' }, example: { ttl: 5000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A smaller connection pool', result: 'Fewer queries run at once and each of them is faster, but the database still builds only 20 pages a second.',
      when: { pool: 'down', coalesce: 'off' }, example: { pool: 10 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A shorter timeout', result: 'Visitors get the error sooner, and a few more of them get one.',
      when: { timeout: 'down', coalesce: 'off' }, example: { timeout: 500 }, failsOn: ['success'],
    },
    {
      tried: 'One query at a time, with a short timeout', result: 'One request builds the page now, but that sometimes takes longer than this timeout. Then everyone who waits for it gives up.',
      when: { coalesce: 'on', timeout: [500, 750] }, example: { coalesce: 'on', timeout: 500, ttl: 20_000 }, failsOn: ['success'],
    },
  ],
  debrief: {
    cause: 'Every 10 seconds the page in the cache expires. Until a new one is stored, every visitor is sent to the database, and they all ask for the same page. About 80 copies of one query arrive before the first of them finishes. The database can build 20 pages a second, so the last ones would wait for about 4 seconds, and the Home API gives up after 1.5. This is called a cache stampede.',
    fix: 'Let one request build the page, and let the others wait for its answer. The database gets one query each time instead of about 80, and the visitors who arrive at that moment wait about 300ms. This is often called request coalescing or single flight.',
    traps: [
      {
        tried: 'Keep the page for longer', result: 'The freeze comes less often, but it is just as bad each time.',
        when: { ttl: 'up', coalesce: 'off' }, example: { ttl: 20_000 }, failsOn: ['success'],
      },
      {
        tried: 'A bigger connection pool', result: 'The database still builds only 20 pages a second. More queries run at once, and each of them is slower.',
        when: { pool: 'up', coalesce: 'off' }, example: { pool: 100 }, failsOn: ['success', 'latency'],
      },
      {
        tried: 'A longer timeout', result: 'A few more visitors get the page before the Home API gives up. The rest still fail.',
        when: { timeout: 'up', coalesce: 'off' }, example: { timeout: 2000 }, failsOn: ['success', 'latency'],
      },
    ],
    reading: { title: 'Scaling Memcache at Facebook, NSDI 2013 (see “leases”)', url: 'https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf' },
  },
}
