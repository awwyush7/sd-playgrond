import type { Drill } from './types'
import { node, edge } from './graph'
import type { NodeConfig } from '../types'

const replica: NodeConfig = { nodeType: 'service', latencyMs: 40, errorRate: 0, workers: 8 }
const REPLICAS = ['search-a', 'search-b', 'search-c']

export const slowReplica: Drill = {
  id: 'one-in-three',
  title: 'One request in three',
  concept: 'Gray failure',
  level: 'Medium',
  minutes: 5,
  summary: 'Search is broken for some people and perfect for others.',
  alert: 'About a third of searches hang until they fail. The rest are as fast as ever. All three search servers pass their health checks.',
  context: [
    'Search receives 100 requests a second.',
    'All three servers run the same version of the code.',
    'Replacing a server takes 30 minutes. You have to keep search working until then.',
  ],
  graph: {
    nodes: [
      node('client', 'Users', 0, 160, { nodeType: 'client', routes: [{ id: 'search', method: 'GET', path: '/search', rps: 100 }] }),
      node('web', 'Web App', 280, 160, { nodeType: 'service', latencyMs: 5, errorRate: 0, workers: 1000, timeoutMs: 3000, maxRetries: 0, backoffMs: 20 }),
      node('lb', 'Load Balancer', 550, 160, { nodeType: 'load-balancer', algorithm: 'round-robin' }),
      node('search-a', 'Search A', 860, 0, replica),
      node('search-b', 'Search B', 860, 160, replica),
      node('search-c', 'Search C', 860, 320, replica),
    ],
    edges: [edge('client', 'web'), edge('web', 'lb'), ...REPLICAS.map(id => edge('lb', id))],
  },
  disturbances: [{ nodeId: 'search-c', fromMs: 5000, untilMs: Infinity, latencyFactor: 12 }],
  liveFromMs: 40_000,
  knobs: [
    { kind: 'choice', id: 'algorithm', nodeIds: ['lb'], field: 'algorithm', where: 'Load Balancer', label: 'Algorithm', initial: 'round-robin', options: [{ value: 'round-robin', label: 'Round robin' }, { value: 'least-connections', label: 'Least connections' }] },
    { kind: 'number', id: 'timeout', nodeIds: ['web'], field: 'timeoutMs', where: 'Web App', label: 'Search timeout', initial: 3000, min: 50, max: 5000, step: 50, unit: 'ms' },
    { kind: 'number', id: 'retries', nodeIds: ['web'], field: 'maxRetries', where: 'Web App', label: 'Retries', initial: 0, min: 0, max: 3, step: 1 },
    { kind: 'number', id: 'workers', nodeIds: REPLICAS, field: 'workers', where: 'Each search server', label: 'Workers', initial: 8, min: 4, max: 32, step: 4 },
  ],
  goal: { minSuccessPct: 99.5, maxP99Ms: 600, fromMs: 20_000, untilMs: 60_000, text: '99.5% of searches succeed, with p99 latency under 600ms.' },
  fix: { algorithm: 'least-connections', timeout: 200, retries: 1 },
  hints: [
    'Compare the three search servers. All of them receive the same traffic. Do all of them finish it?',
    'Least connections sends less traffic to a busy server, but it still sends some. What should happen to a request that lands there?',
  ],
  debrief: {
    cause: 'Search C became 12 times slower without failing. Its health check only asks if it is alive, so the load balancer kept giving it a third of the traffic. That is about 33 requests a second for a server that can now finish about 17.',
    fix: 'It takes two changes. Least connections notices that C has many open requests and sends most traffic elsewhere. A few requests still reach C, so the Web App needs a short timeout and a retry, which will most likely reach a healthy server.',
    traps: [
      { tried: 'Only least connections', result: 'Almost everything succeeds, but the few requests that reach C are slow enough to break the p99 goal.' },
      { tried: 'Only a timeout and a retry', result: 'Round robin still sends a third of all attempts to C, so many retries fail as well.' },
      { tried: 'More workers', result: 'C stops queueing, but each search on it still takes about half a second or more.' },
    ],
    reading: { title: 'The Tail at Scale, by Jeffrey Dean and Luiz André Barroso', url: 'https://research.google/pubs/the-tail-at-scale/' },
  },
}
