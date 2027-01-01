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
      node('web', 'Web App', 290, 120, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 3000, timeoutMs: 5000, maxRetries: 0, backoffMs: 200 }),
      node('tickets', 'Ticket API', 580, 120, { nodeType: 'service', latencyMs: 200, errorRate: 0, workers: 20, queueLimit: 1000 }),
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
  debrief: {
    cause: 'Every second, 30 more fans arrive than the Ticket API can serve. The line grows to its limit of 1000 and stays there, which means a wait of about 10 seconds. The Web App gives up after 5 seconds, but the purchase stays in line. So the Ticket API works at full speed on purchases whose fans have already left.',
    fix: 'Keep the line short, and refuse the rest at once. With room for 40, an accepted purchase waits about 0.4 seconds, so its fan is still there when it finishes. About 1 in 4 fans is told to try again right away, which is better than a long wait that fails. This is called load shedding.',
    traps: [
      { tried: 'A longer timeout in the Web App', result: 'The line is 10 seconds long. Fans wait for 9 of them and then fail anyway.' },
      { tried: 'More workers', result: '24 workers finish about 120 purchases a second, which is still less than 130. The line fills up all the same.' },
      { tried: 'No line at all, with 20 workers', result: 'Traffic comes in bunches. Fans are refused during a bunch, although a worker would have been free a moment later.' },
    ],
    reading: { title: 'Addressing Cascading Failures, from the Google SRE book', url: 'https://sre.google/sre-book/addressing-cascading-failures/' },
  },
}
