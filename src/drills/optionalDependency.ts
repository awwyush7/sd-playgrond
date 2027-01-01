import type { Drill } from './types'
import { node, edge } from './graph'

export const optionalDependency: Drill = {
  id: 'optional-part',
  title: 'The part nobody needs',
  concept: 'Circuit breaker and fallback',
  level: 'Medium',
  minutes: 6,
  summary: 'Product pages will not load. Nothing is wrong with the product service.',
  alert: 'Product pages have been timing out for 30 seconds. The Product API has no errors of its own in the log. The team that runs Suggestions says their service is overloaded, and that they need an hour to fix it.',
  context: [
    'Product pages are loaded 120 times a second.',
    'Each page asks Suggestions for a “You may also like” box. This normally takes about 40ms.',
    'The page is still useful without that box.',
  ],
  graph: {
    nodes: [
      node('client', 'Shoppers', 0, 120, { nodeType: 'client', routes: [{ id: 'product', method: 'GET', path: '/product', rps: 120 }] }),
      node('gateway', 'API Gateway', 270, 120, { nodeType: 'gateway', rules: [{ id: 'product', method: 'GET', pathPrefix: '/product', targetNodeId: 'product' }] }),
      node('product', 'Product API', 550, 120, { nodeType: 'service', latencyMs: 15, errorRate: 0, workers: 100, timeoutMs: 2000, maxRetries: 0, breakerPct: 0, breakerCooldownMs: 5000, onDependencyFailure: 'error' }),
      node('suggestions', 'Suggestions', 820, 120, { nodeType: 'service', latencyMs: 40, errorRate: 0, workers: 5000 }),
    ],
    edges: [edge('client', 'gateway'), edge('gateway', 'product'), edge('product', 'suggestions')],
  },
  disturbances: [{ nodeId: 'suggestions', fromMs: 10_000, untilMs: Infinity, latencyFactor: 200 }],
  liveFromMs: 40_000,
  knobs: [
    { kind: 'number', id: 'timeout', nodeIds: ['product'], field: 'timeoutMs', where: 'Product API', label: 'Suggestions timeout', initial: 2000, min: 200, max: 3000, step: 100, unit: 'ms' },
    { kind: 'choice', id: 'failure', nodeIds: ['product'], field: 'onDependencyFailure', where: 'Product API', label: 'When suggestions fail', initial: 'error', options: [{ value: 'error', label: 'Fail the whole page' }, { value: 'fallback', label: 'Show the page without them' }] },
    { kind: 'number', id: 'breaker', nodeIds: ['product'], field: 'breakerPct', where: 'Product API', label: 'Stop calling when this many calls fail (0 = never stop)', initial: 0, min: 0, max: 100, step: 10, unit: '%' },
    { kind: 'number', id: 'workers', nodeIds: ['product'], field: 'workers', where: 'Product API', label: 'Workers', initial: 100, min: 50, max: 400, step: 50 },
  ],
  goal: { minSuccessPct: 99.5, maxP99Ms: 150, fromMs: 20_000, untilMs: 60_000, text: '99.5% of product pages load, with p99 latency under 150ms.' },
  fix: { failure: 'fallback', breaker: 50 },
  hints: [
    'Look at the workers of the Product API. What are all of them doing?',
    'It takes two decisions: what to show when suggestions fail, and how long to keep asking a service that is down.',
  ],
  wrongTurns: [
    {
      tried: 'Show the page without them, with more workers', result: 'The workers last longer now, but every page still waits for the whole timeout before it loads.',
      when: { failure: 'fallback', breaker: 0, timeout: [900, 3000], workers: 'up' }, example: { failure: 'fallback', workers: 400 }, failsOn: ['latency'],
    },
    {
      tried: 'Only a shorter timeout', result: 'A page that gets no suggestions in time still fails, and Suggestions now takes about 8 seconds to answer.',
      when: { failure: 'error', breaker: 0, timeout: 'down' }, example: { timeout: 200 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A longer timeout', result: 'Every page now holds its worker for even longer, and Suggestions takes about 8 seconds to answer.',
      when: { failure: 'error', breaker: 0, timeout: 'up' }, example: { timeout: 3000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'More workers', result: 'Every page still waits for suggestions until the timeout, and then it fails.',
      when: { failure: 'error', breaker: 0, workers: 'up' }, example: { workers: 400 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'Fewer workers', result: 'The pages run out of workers even sooner.',
      when: { breaker: 0, workers: 'down', timeout: [500, 3000] }, example: { workers: 50 }, failsOn: ['success', 'latency'],
    },
  ],
  debrief: {
    cause: 'Suggestions now takes 8 seconds to answer, and the Product API waits 2 seconds for it on every page. At 120 pages a second, that keeps 240 workers waiting. There are only 100, so new requests have to queue for a worker. A box that nobody needs used up the capacity of the whole page.',
    fix: 'It takes two changes. Show the page without the box when suggestions fail, and stop calling a service that keeps failing. The second part is a circuit breaker. When too many calls fail it opens, and the call is skipped. Every 5 seconds it lets one trial call through, and it closes again when a trial works.',
    traps: [
      {
        tried: 'Only show the page without them', result: 'Every page still waits for the whole timeout before it gives up on suggestions, so the workers still run out.',
        when: [{ failure: 'fallback', breaker: 0, timeout: [900, 3000], workers: [50, 100] }, { failure: 'fallback', breaker: 0, timeout: [500, 800], workers: 50 }], example: { failure: 'fallback' }, failsOn: ['success', 'latency'],
      },
      {
        tried: 'Only stop calling', result: 'The Product API is fast again, but every fast answer is an error.',
        when: { failure: 'error', breaker: 'up' }, example: { breaker: 50 }, failsOn: ['success'],
      },
      {
        tried: 'Show the page without them, with a 200ms timeout', result: 'The pages load, but each of them waits for the whole timeout first. Even 200ms is too long for the goal.',
        when: [{ failure: 'fallback', breaker: 0, timeout: [200, 800], workers: [100, 400] }, { failure: 'fallback', breaker: 0, timeout: [200, 400], workers: 50 }], example: { failure: 'fallback', timeout: 200 }, failsOn: ['latency'],
      },
    ],
    reading: { title: 'CircuitBreaker, by Martin Fowler', url: 'https://martinfowler.com/bliki/CircuitBreaker.html' },
  },
}
