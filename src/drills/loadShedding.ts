import type { Drill } from './types'
import { node, edge } from './graph'

export const loadShedding: Drill = {
  id: 'nobody-buys',
  title: 'Everyone waits, nobody buys',
  concept: 'Load shedding',
  level: 'Hard',
  minutes: 7,
  summary: 'The ticket server is working at full speed. Almost no one gets a ticket.',
  alert: 'Ticket sales opened a minute ago. The Ticket API is up and finishes about 100 purchases every second, but almost every fan gets an error.',
  context: [
    '130 fans try to buy every second, and a purchase takes about 200ms.',
    'The Ticket API has 20 workers, so it can finish about 100 purchases a second.',
    'The payment provider allows at most 24 workers, so you cannot serve everyone.',
  ],
  graph: {
    nodes: [
      node('client', 'Fans', 0, 120, { nodeType: 'client', routes: [{ id: 'buy', method: 'POST', path: '/tickets', rps: 130 }] }),
      node('web', 'Web App', 270, 120, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 3000, timeoutMs: 5000, maxRetries: 0, backoffMs: 200 }),
      node('tickets', 'Ticket API', 550, 120, { nodeType: 'service', latencyMs: 200, errorRate: 0, workers: 20, queueLimit: 1000 }),
    ],
    edges: [edge('client', 'web'), edge('web', 'tickets')],
  },
  disturbances: [],
  liveFromMs: 60_000,
  knobs: [
    { kind: 'number', id: 'timeout', nodeIds: ['web'], field: 'timeoutMs', where: 'Web App', label: 'Ticket API timeout', initial: 5000, min: 500, max: 9000, step: 500, unit: 'ms' },
    { kind: 'number', id: 'retries', nodeIds: ['web'], field: 'maxRetries', where: 'Web App', label: 'Retries', initial: 0, min: 0, max: 3, step: 1 },
    { kind: 'number', id: 'queue', nodeIds: ['tickets'], field: 'queueLimit', where: 'Ticket API', label: 'Requests allowed to wait in line', initial: 1000, min: 0, max: 2000, step: 20 },
    { kind: 'number', id: 'workers', nodeIds: ['tickets'], field: 'workers', where: 'Ticket API', label: 'Workers', initial: 20, min: 10, max: 24, step: 2 },
  ],
  goal: { minSuccessPct: 75, maxP99Ms: 1500, fromMs: 40_000, untilMs: 90_000, text: 'At least 75% of purchases succeed, with p99 latency under 1.5 seconds.' },
  fix: { queue: 40 },
  hints: [
    'The line holds 1000 purchases and 100 are finished every second. How long does a new purchase wait?',
    'The Web App gives up after 5 seconds, but the purchase stays in line. Who are the 100 finished purchases a second for?',
    'If you cannot serve everyone, when is the best moment to say no?',
  ],
  wrongTurns: [
    {
      tried: 'A shorter timeout in the Web App', result: 'Fans give up sooner, but their purchases stay in line, and the Ticket API still works on them.',
      when: { timeout: 'down', queue: [1000, 2000] }, example: { timeout: 500 }, failsOn: ['success'],
    },
    {
      tried: 'Retries', result: 'The line is already full of purchases that nobody waits for. Retries only add more of them.',
      when: { retries: 'up', queue: [1000, 2000] }, example: { retries: 1 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A longer line', result: 'Fans only wait longer in it. The Ticket API still finishes about 100 purchases a second.',
      when: { queue: 'up', workers: 20 }, example: { queue: 2000 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'Fewer workers', result: 'Each worker finishes about 5 purchases a second. With fewer of them, even fewer fans get a ticket.',
      when: { workers: 'down' }, example: { workers: 10 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A shorter line that is still longer than the timeout', result: 'The line is shorter, but a fan at the end of it still waits for longer than the Web App does.',
      when: [{ queue: [480, 980], timeout: [3500, 5000], workers: [10, 20] }, { queue: [320, 980], timeout: [1500, 3000], workers: [10, 20] }, { queue: [120, 980], timeout: [500, 1000], workers: [10, 20] }, { queue: [700, 980], timeout: [5500, 6500], workers: [10, 20] }, { queue: [480, 980], timeout: [500, 3500], workers: [22, 24] }, { queue: [640, 980], timeout: [4000, 5000], workers: [22, 24] }], example: { queue: 600 }, failsOn: ['success', 'latency'],
    },
    {
      tried: 'A shorter line that still takes seconds', result: 'Purchases get through now, but the line is still too long. Every 100 places in it cost a fan about one second.',
      when: [{ queue: [100, 460], timeout: [5000, 9000], workers: [20, 24] }, { queue: [480, 540], timeout: [6000, 9000], workers: [20, 24] }, { queue: [560, 680], timeout: [7500, 9000], workers: [20, 24] }, { queue: [480, 500], timeout: 5000, workers: [22, 24] }, { queue: [100, 300], timeout: [3500, 4500], workers: [20, 24] }], example: { queue: 300 }, failsOn: ['latency'],
    },
    {
      tried: 'A short line with retries', result: 'The line is short enough now. But a refused fan waits and tries again, and all of that waiting breaks the p99 goal.',
      when: { queue: [20, 80], retries: 'up' }, example: { queue: 60, retries: 3 }, failsOn: ['latency'],
    },
  ],
  debrief: {
    cause: 'Every second, 30 more fans arrive than the Ticket API can serve. The line grows to its limit of 1000 and stays there, which means a wait of about 10 seconds. The Web App gives up after 5 seconds, but the purchase stays in line. So the Ticket API works at full speed on purchases whose fans have already left.',
    fix: 'Keep the line short, and refuse the rest at once. With room for 40, an accepted purchase waits about 0.4 seconds, so its fan is still there when it finishes. About 1 in 4 fans is told to try again right away, which is better than a long wait that fails. This is called load shedding.',
    traps: [
      {
        tried: 'A longer timeout in the Web App', result: 'The line is about 10 seconds long. Even with a timeout of 9 seconds, fans wait and then fail anyway.',
        when: { timeout: 'up', queue: [1000, 2000], workers: [10, 20] }, example: { timeout: 9000 }, failsOn: ['success', 'latency'],
      },
      {
        tried: 'More workers', result: '24 workers finish about 120 purchases a second, which is still less than 130. The line fills up all the same.',
        when: { workers: 'up', queue: [1000, 2000] }, example: { workers: 24 }, failsOn: ['success', 'latency'],
      },
      {
        tried: 'No line at all, with 20 workers', result: 'Traffic comes in bunches. Fans are refused during a bunch, although a worker would have been free a moment later.',
        when: { queue: 0, workers: [10, 20] }, example: { queue: 0 }, failsOn: ['success'],
      },
    ],
    reading: { title: 'Addressing Cascading Failures, from the Google SRE book', url: 'https://sre.google/sre-book/addressing-cascading-failures/' },
  },
}
