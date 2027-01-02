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
      node('web', 'Web App', 270, 120, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 1000, timeoutMs: 600, maxRetries: 0, backoffMs: 20 }),
      node('orders', 'Orders API', 550, 120, { nodeType: 'service', latencyMs: 10, errorRate: 0, workers: 1000, timeoutMs: 1000, maxRetries: 2, backoffMs: 20 }),
      node('stock', 'Stock API', 820, 120, { nodeType: 'service', latencyMs: 30, errorRate: 0, workers: 100 }),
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
  wrongTurns: [
    {
      tried: 'A timeout in the Web App that is still too short', result: 'The Orders API waits at least that long before it tries again, so the Web App still gives up first.',
      when: { timeout: [1000, 2000], webTimeout: [700, 1000], webRetries: 0, retries: [1, 5] }, example: { webTimeout: 1000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A shorter timeout in the Web App', result: 'The Web App now gives up even sooner, so a retry in the Orders API has less time to help.',
      when: { webTimeout: 'down', webRetries: 0 }, example: { webTimeout: 500 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A timeout that is a little shorter in the Orders API', result: 'The Orders API still waits so long that a retry has too little time left before the Web App gives up.',
      when: { timeout: [550, 950], webTimeout: 600, webRetries: 0, retries: [1, 5] }, example: { timeout: 800 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A timeout in the Orders API that is almost short enough', result: 'The retry finishes in time now. But 4 in 100 customers first wait for a lost call, and that is enough to break the p99 goal.',
      when: [{ timeout: [350, 500], webTimeout: [600, 3000], retries: [1, 5] }, { timeout: [550, 950], webTimeout: [1100, 3000], retries: [1, 5] }, { timeout: [350, 550], webRetries: 'up', webTimeout: 600 }], example: { timeout: 500 }, failsOn: ['latency'],
    },
    {
      tried: 'A longer timeout in the Orders API', result: 'The Orders API now waits even longer before it tries again, and the Web App gives up before that.',
      when: { timeout: 'up', webTimeout: { atMost: 'timeout' }, webRetries: 0 }, example: { timeout: 2000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'Fewer retries in the Orders API', result: 'This changes nothing, because even the first retry starts after the Web App has given up.',
      when: { retries: 'down', webTimeout: { atMost: 'timeout' }, webRetries: 0 }, example: { retries: 0 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'No retry at all', result: 'The Orders API notices a lost call before the Web App gives up, but then it does not try again.',
      when: { retries: 0, webTimeout: { above: 'timeout' }, webRetries: 0 }, example: { retries: 0, timeout: 150 }, failsOn: ['success'],
    },
    {
      tried: 'A 50ms timeout in the Orders API', result: 'The Stock API sometimes needs longer than 50ms, so this timeout also cuts off normal answers.',
      when: { timeout: 50 }, example: { timeout: 50, retries: 1 }, failsOn: ['success'],
    },
  ],
  debrief: {
    cause: 'The Orders API waits 1000ms before it decides that a call is lost. The Web App waits only 600ms for the Orders API. By the time the retry starts, the Web App has already shown an error. The retry works, but nobody is there to use the answer.',
    fix: 'Make the inner timeout short enough that a retry fits inside the outer one. The Stock API answers in about 30ms, so 150ms is long enough to be sure that a call is lost. The retry then finishes long before the Web App gives up. A short timeout with retries in the Web App works too, for the same reason.',
    traps: [
      {
        tried: 'A longer timeout in the Web App', result: 'The retry now has time to finish, but those customers wait for more than a second.',
        when: [{ webTimeout: { above: 'timeout' }, timeout: [1000, 2000], retries: [1, 5] }, { webTimeout: { above: 'timeout' }, timeout: [1000, 2000], webRetries: 'up' }], example: { webTimeout: 3000 }, failsOn: ['latency'],
      },
      {
        tried: 'More retries in the Orders API', result: 'They start even later than the first one, so nothing changes.',
        when: { retries: 'up', webTimeout: { atMost: 'timeout' }, webRetries: 0 }, example: { retries: 5 }, failsOn: ['success', 'latency'],
      },
      {
        tried: 'Only a retry in the Web App', result: 'Almost everything succeeds, but the retry only starts after the Web App has waited for its whole timeout.',
        when: { webRetries: 'up', webTimeout: { atMost: 'timeout' }, timeout: [600, 2000] }, example: { webRetries: 1 }, failsOn: ['latency'],
      },
    ],
    reading: { title: 'Timeouts, retries, and backoff with jitter, by Marc Brooker', url: 'https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter' },
  },
}
