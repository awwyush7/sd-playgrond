import type { Drill } from './types'
import { node, edge } from './graph'

export const timeoutChain: Drill = {
  id: 'too-late',
  title: 'The retry that never helped',
  concept: 'Timeout budgets',
  level: 'Medium',
  minutes: 5,
  summary: 'The Orders API retries every lost call. Customers still see every one of them fail.',
  alert: 'About 4% of order pages fail. A faulty network switch is dropping some of the calls to the Stock API, and it will take hours to replace. The Orders API already retries lost calls, but customers still see every one of them fail.',
  context: [
    'The order page is loaded 100 times a second.',
    '4 in 100 calls to the Stock API never get an answer.',
    'When a call does get through, the Stock API answers in about 30ms.',
  ],
  graph: {
    nodes: [
      node('client', 'Customers', 0, 120, { nodeType: 'client', routes: [{ id: 'order', method: 'GET', path: '/order', rps: 100 }] }),
      node('web', 'Web App', 290, 120, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 1000, timeoutMs: 600, maxRetries: 0, backoffMs: 20 }),
      node('orders', 'Orders API', 580, 120, { nodeType: 'service', latencyMs: 10, errorRate: 0, workers: 1000, timeoutMs: 1000, maxRetries: 2, backoffMs: 20 }),
      node('stock', 'Stock API', 870, 120, { nodeType: 'service', latencyMs: 30, errorRate: 0, workers: 100 }),
    ],
    edges: [edge('client', 'web'), edge('web', 'orders'), edge('orders', 'stock')],
  },
  disturbances: [{ nodeId: 'stock', fromMs: 5000, untilMs: Infinity, latencyFactor: 1, lostPct: 4 }],
  liveFromMs: 40_000,
  knobs: [
    { kind: 'number', id: 'webTimeout', nodeIds: ['web'], field: 'timeoutMs', where: 'Web App', label: 'Orders API timeout', initial: 600, min: 100, max: 3000, step: 100, unit: 'ms' },
    { kind: 'number', id: 'webRetries', nodeIds: ['web'], field: 'maxRetries', where: 'Web App', label: 'Retries', initial: 0, min: 0, max: 3, step: 1 },
    { kind: 'number', id: 'timeout', nodeIds: ['orders'], field: 'timeoutMs', where: 'Orders API', label: 'Stock API timeout', initial: 1000, min: 50, max: 2000, step: 50, unit: 'ms' },
    { kind: 'number', id: 'retries', nodeIds: ['orders'], field: 'maxRetries', where: 'Orders API', label: 'Retries', initial: 2, min: 0, max: 5, step: 1 },
  ],
  goal: { minSuccessPct: 99.5, maxP99Ms: 400, fromMs: 20_000, untilMs: 60_000, text: '99.5% of requests succeed, with p99 latency under 400ms.' },
  fix: { timeout: 150 },
  hints: [
    'Follow one lost call. When does the Orders API start its retry, and is the Web App still waiting at that moment?',
    'The first try and the retry together have to fit inside the time that the Web App is willing to wait.',
  ],
  debrief: {
    cause: 'The Orders API waits 1000ms before it decides that a call is lost. The Web App waits only 600ms for the Orders API. By the time the retry starts, the Web App has already shown an error. The retry works, but nobody is there to use the answer.',
    fix: 'Make the inner timeout short enough that a retry fits inside the outer one. The Stock API answers in about 30ms, so 150ms is long enough to be sure that a call is lost. The retry then finishes long before the Web App gives up. A short timeout with retries in the Web App works too, for the same reason.',
    traps: [
      { tried: 'A longer timeout in the Web App', result: 'The retry now has time to finish, but those customers wait for more than a second.' },
      { tried: 'More retries in the Orders API', result: 'They start even later than the first one, so nothing changes.' },
      { tried: 'Only a retry in the Web App', result: 'Almost everything succeeds, but the retry only starts after the full 600ms.' },
    ],
    reading: { title: 'Timeouts, retries, and backoff with jitter, by Marc Brooker', url: 'https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter' },
  },
}
