import type { Drill } from './types'
import { node, edge } from './graph'

export const slowThirdParty: Drill = {
  id: 'waiting-on-the-courier',
  title: 'Waiting on the courier',
  concept: 'Fan-out and tail latency',
  level: 'Hard',
  minutes: 8,
  summary: 'Product pages take over a second. Our own services answer in about 50ms.',
  alert: 'Product pages have been slow for 30 seconds, and some fail. Prices and Stock look normal on their dashboards. The courier whose API gives the delivery date says their service is slow today, with no fix in sight.',
  context: [
    'Product pages are loaded 200 times a second.',
    'Each page needs a price (about 40ms), the stock level (about 60ms) and a delivery date from the courier (about 150ms on a normal day).',
    'A page without a delivery date still sells. It shows “Delivery date at checkout”.',
  ],
  graph: {
    nodes: [
      node('client', 'Shoppers', 0, 160, { nodeType: 'client', routes: [{ id: 'product', method: 'GET', path: '/product', rps: 200 }] }),
      node('gateway', 'API Gateway', 270, 160, { nodeType: 'gateway', rules: [{ id: 'product', method: 'GET', pathPrefix: '/product', targetNodeId: 'page' }] }),
      node('page', 'Product page', 550, 160, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 200, timeoutMs: 3000, maxRetries: 0, onDependencyFailure: 'error', callOrder: 'sequential' }),
      node('prices', 'Prices', 830, 0, { nodeType: 'service', latencyMs: 40, errorRate: 0, workers: 2000 }),
      node('stock', 'Stock', 830, 160, { nodeType: 'service', latencyMs: 60, errorRate: 0, workers: 2000 }),
      node('courier', 'Courier API', 830, 320, { nodeType: 'service', latencyMs: 150, errorRate: 0, workers: 5000 }),
    ],
    edges: [edge('client', 'gateway'), edge('gateway', 'page'), edge('page', 'prices'), edge('page', 'stock'), edge('page', 'courier')],
  },
  disturbances: [{ nodeId: 'courier', fromMs: 10_000, untilMs: Infinity, latencyFactor: 6 }],
  liveFromMs: 40_000,
  knobs: [
    { kind: 'choice', id: 'order', nodeIds: ['page'], field: 'callOrder', where: 'Product page', label: 'Calls Prices, Stock and the courier', initial: 'sequential', options: [{ value: 'sequential', label: 'One after another' }, { value: 'parallel', label: 'All at once' }] },
    { kind: 'number', id: 'timeout', nodeIds: ['page'], field: 'timeoutMs', where: 'Product page', label: 'Timeout for each call', initial: 3000, min: 100, max: 3000, step: 50, unit: 'ms' },
    { kind: 'choice', id: 'courierFails', nodeIds: [], edgeIds: ['page-courier'], field: 'onFailure', where: 'Product page', label: 'When the courier call fails', initial: 'error', options: [{ value: 'error', label: 'Fail the whole page' }, { value: 'continue', label: 'Show the page without a delivery date' }] },
    { kind: 'number', id: 'workers', nodeIds: ['page'], field: 'workers', where: 'Product page', label: 'Workers', initial: 200, min: 100, max: 800, step: 100 },
  ],
  goal: { minSuccessPct: 99.5, maxP99Ms: 300, fromMs: 20_000, untilMs: 60_000, text: '99.5% of product pages load, with p99 latency under 300ms.' },
  fix: { order: 'parallel', timeout: 250, courierFails: 'continue' },
  hints: [
    'Add up what one page waits for. Does it need to wait for the price before it asks for the stock level?',
    'Even all at once, a page is as slow as its slowest call. How long is the delivery date worth waiting for?',
    'A call that gives up has to fail something. Which is better: no page, or a page without a delivery date?',
    'Prices and Stock have to answer for the page to make sense. Whatever timeout you pick must leave them enough time.',
  ],
  wrongTurns: [
    {
      tried: 'All at once, with a timeout in between', result: 'Every courier call that runs into the timeout fails the whole page.',
      when: { order: 'parallel', courierFails: 'error', timeout: [500, 1950] }, example: { order: 'parallel', timeout: 1000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'All at once, with a timeout that is too long', result: 'The courier is slower than this timeout for most pages, so most pages wait for all of it.',
      when: { order: 'parallel', courierFails: 'continue', timeout: [300, 600] }, example: { order: 'parallel', timeout: 400, courierFails: 'continue' }, failsOn: ['latency'],
    },
    {
      tried: 'All at once and no delivery date, with a long timeout', result: 'The page no longer fails when the courier does, but it still waits for it, and that takes about a second.',
      when: { order: 'parallel', courierFails: 'continue', timeout: [650, 3000] }, example: { order: 'parallel', courierFails: 'continue' }, failsOn: ['latency'],
    },
    {
      tried: 'Only a shorter timeout', result: 'A courier call that runs into the timeout still fails the whole page, and the three calls still add up.',
      when: { order: 'sequential', courierFails: 'error', timeout: 'down' }, example: { timeout: 1000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'Only the page without a delivery date', result: 'The page no longer fails when the courier does, but it still waits up to 3 seconds for it.',
      when: { order: 'sequential', courierFails: 'continue', timeout: 3000 }, example: { courierFails: 'continue' }, failsOn: ['latency'],
    },
    {
      tried: 'Fewer workers', result: 'The pages run out of workers even sooner.',
      when: { workers: 'down', timeout: [2000, 3000] }, example: { workers: 100 }, failsOn: ['success', 'latency'],
    },
  ],
  debrief: {
    cause: 'The Product page asked Prices, then Stock, then the courier, one after another. On a normal day that adds up to about 250ms. Today the courier takes about a second, and much longer now and then. Each page held a worker for all of it, so at 200 pages a second the 200 workers ran out, pages queued, and the slowest ones hit the 3-second timeout.',
    fix: 'Three changes. Ask all three at once, so a page waits for its slowest call instead of the sum. Give each call 250ms: enough for Prices and Stock, and a limit on what a slow courier can cost. And show the page without a delivery date when that call fails, but not without a price or a stock level. The courier is still slow, but a page now waits 250ms for it at most.',
    traps: [
      {
        tried: 'Only ask all at once', result: 'Pages now wait for the courier alone, which still takes about a second.',
        when: { order: 'parallel', courierFails: 'error', timeout: [2000, 3000] }, example: { order: 'parallel' }, failsOn: ['latency'],
      },
      {
        tried: 'A 250ms timeout and no delivery date, still one after another', result: 'Price and stock take about 100ms before the courier is even asked, and the wait for the courier comes on top of that.',
        when: { order: 'sequential', courierFails: 'continue', timeout: 'down' }, example: { timeout: 250, courierFails: 'continue' }, failsOn: ['latency'],
      },
      {
        tried: 'All at once with a 250ms timeout, but fail the page', result: 'The courier needs longer than that today, so pages are fast again and every one of them is an error.',
        when: { order: 'parallel', courierFails: 'error', timeout: [100, 450] }, example: { order: 'parallel', timeout: 250 }, failsOn: ['success'],
      },
      {
        tried: 'All at once with a 100ms timeout', result: 'Every slow answer from Stock now fails the page. A page cannot be sold without a stock level.',
        when: { courierFails: 'continue', timeout: [100, 150] }, example: { order: 'parallel', timeout: 100, courierFails: 'continue' }, failsOn: ['success'],
      },
      {
        tried: 'More workers', result: 'No page has to queue for a worker any more, but each one still waits about a second.',
        when: { workers: 'up', timeout: [2000, 3000] }, example: { workers: 800 }, failsOn: ['latency'],
      },
    ],
    reading: { title: 'The Tail at Scale, by Jeffrey Dean and Luiz André Barroso', url: 'https://research.google/pubs/the-tail-at-scale/' },
  },
}
