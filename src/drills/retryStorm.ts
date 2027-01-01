import type { Drill } from './types'
import { node, edge } from './graph'

export const retryStorm: Drill = {
  id: 'still-down',
  title: 'It recovered, but we did not',
  concept: 'Retry storms',
  level: 'Hard',
  minutes: 8,
  summary: 'The slow dependency is healthy again. Checkout is still down.',
  alert: 'Checkout has been failing since the payment provider slowed down for 8 seconds. The provider recovered some time ago, but almost every checkout still fails.',
  context: [
    'Customers start 100 checkouts a second.',
    'The Payments API has 10 workers and takes about 40ms, so it can handle about 250 calls a second.',
    'On a normal day 2% of payment calls fail for no clear reason. That is why someone added retries.',
  ],
  graph: {
    nodes: [
      node('client', 'Customers', 0, 120, { nodeType: 'client', routes: [{ id: 'checkout', method: 'POST', path: '/checkout', rps: 100 }] }),
      node('gateway', 'API Gateway', 270, 120, { nodeType: 'gateway', rules: [{ id: 'checkout', method: 'POST', pathPrefix: '/checkout', targetNodeId: 'checkout' }] }),
      node('checkout', 'Checkout', 550, 120, { nodeType: 'service', latencyMs: 10, errorRate: 0, workers: 500, timeoutMs: 300, maxRetries: 3, backoffMs: 50, retryBudgetPct: 100 }),
      node('payments', 'Payments API', 820, 120, { nodeType: 'service', latencyMs: 40, errorRate: 2, workers: 10 }),
    ],
    edges: [edge('client', 'gateway'), edge('gateway', 'checkout'), edge('checkout', 'payments')],
  },
  disturbances: [{ nodeId: 'payments', fromMs: 10_000, untilMs: 18_000, latencyFactor: 10 }],
  liveFromMs: 40_000,
  knobs: [
    { kind: 'number', id: 'timeout', nodeIds: ['checkout'], field: 'timeoutMs', where: 'Checkout', label: 'Payment timeout', initial: 300, min: 100, max: 1000, step: 50, unit: 'ms' },
    { kind: 'number', id: 'retries', nodeIds: ['checkout'], field: 'maxRetries', where: 'Checkout', label: 'Retries per request', initial: 3, min: 0, max: 5, step: 1 },
    { kind: 'number', id: 'backoff', nodeIds: ['checkout'], field: 'backoffMs', where: 'Checkout', label: 'Backoff before a retry', initial: 50, min: 0, max: 1000, step: 50, unit: 'ms' },
    { kind: 'number', id: 'budget', nodeIds: ['checkout'], field: 'retryBudgetPct', where: 'Checkout', label: 'Retry budget (retries allowed per 100 requests)', initial: 100, min: 5, max: 100, step: 5 },
  ],
  goal: { minSuccessPct: 99.5, maxP99Ms: 700, fromMs: 30_000, untilMs: 60_000, text: 'Within 12 seconds of the provider recovering, 99.5% of checkouts succeed, with p99 latency under 700ms.' },
  fix: { budget: 10 },
  hints: [
    'Customers start 100 checkouts a second. How many calls a second does the Payments API receive?',
    'A timed-out call is not cancelled. The Payments API still does the work, and nobody uses the answer.',
    'Without retries you lose 2% of checkouts on a normal day. You need a limit that allows a few retries but not a flood of them.',
  ],
  wrongTurns: [
    {
      tried: 'A large retry budget', result: 'This still allows too many retries. The Payments API can handle them, but its queue drains too slowly to meet the goal.',
      when: { budget: [70, 95], retries: [1, 5] }, example: { budget: 95 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A retry budget with a long backoff', result: 'The Payments API recovers, but each retry first waits for up to a second, and that is enough to break the p99 goal.',
      when: { budget: [5, 65], backoff: [700, 1000], retries: [1, 5] }, example: { budget: 10, backoff: 1000 }, failsOn: ['latency'],
    },
    {
      tried: 'A retry budget with a 100ms timeout', result: 'The Payments API recovers, but some of its normal answers take longer than 100ms, and this timeout cuts them off.',
      when: { timeout: 100, budget: [5, 65], retries: [1, 5] }, example: { timeout: 100, budget: 60 }, failsOn: ['success'],
    },
    {
      tried: 'Two retries', result: 'Two retries are up to 300 calls a second, and the Payments API can handle 250. The queue never drains.',
      when: { retries: 2, budget: 100 }, example: { retries: 2 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'More retries', result: 'Every checkout can now make even more calls, so the Payments API falls further behind.',
      when: { retries: 'up', budget: 100 }, example: { retries: 5 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'No wait before a retry', result: 'The retries arrive even sooner, and there are just as many of them.',
      when: { backoff: 'down', retries: [2, 5], budget: 100 }, example: { backoff: 0 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A shorter timeout', result: 'Checkout gives up and retries even sooner, while the Payments API still works on the calls it gave up on.',
      when: { timeout: 'down', retries: [2, 5], budget: 100 }, example: { timeout: 100 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A longer timeout', result: 'The line at the Payments API is several seconds long, so every call still times out and is retried.',
      when: { timeout: 'up', retries: [2, 5], budget: 100 }, example: { timeout: 1000 }, failsOn: ['success', 'latency'],
    },
  ],
  debrief: {
    cause: 'While payments were slow, calls timed out and each checkout made up to 4 attempts. That is about 400 calls a second for a service that can handle 250. When the provider recovered, the queue was so long that every call still timed out, which caused more retries. The system stayed down because of its own traffic. This is called a metastable failure.',
    fix: 'Keep the retries, but limit them as a share of all traffic. With a 10% or 20% budget, the 2% of random failures still get a second chance. In an outage the extra load stays at 10% or 20% instead of 300%, so the queue drains.',
    traps: [
      {
        tried: 'No retries', result: 'Checkout recovers, but the normal 2% of failures now reach customers.',
        when: { retries: 0 }, example: { retries: 0 }, failsOn: ['success'],
      },
      {
        tried: 'A longer backoff', result: 'The same number of retries arrive, only later. The Payments API is still overloaded.',
        when: { backoff: 'up', retries: [2, 5], budget: 100 }, example: { backoff: 1000 }, failsOn: ['success', 'latency'],
      },
      {
        tried: 'One retry with no budget', result: 'This is up to 200 calls a second, just under the limit. The queue drains too slowly to meet the goal.',
        when: { retries: 1, budget: 100 }, example: { retries: 1 }, failsOn: ['success'],
      },
    ],
    reading: { title: 'Metastable Failures in Distributed Systems, HotOS 2021', url: 'https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf' },
  },
}
