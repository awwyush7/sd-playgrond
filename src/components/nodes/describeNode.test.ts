import { expect, test } from 'vitest'
import { describeLoad, describeSettings } from './describeNode'

const metrics = { throughput: 408, errorRate: 41, p99Latency: 4136, queueDepth: 998, busy: 10, capacity: 10 }

test('a node in trouble says so in words', () => {
  expect(describeLoad(metrics).map(l => l.text)).toEqual(['408/s', 'p99 4.1s', 'all 10 busy', '41% fail', '998 waiting'])
})

test('a healthy node stays short', () => {
  expect(describeLoad({ ...metrics, errorRate: 0, queueDepth: 0, capacity: 0, breaker: 'closed' }).map(l => l.text)).toEqual(['408/s', 'p99 4.1s'])
})

test('settings use the right number', () => {
  expect(describeSettings({ nodeType: 'service', latencyMs: 40, errorRate: 0, workers: 1 })).toEqual(['40ms, 1 worker'])
  expect(describeSettings({ nodeType: 'load-balancer', algorithm: 'key-hash', copiesPerKey: 3 })).toEqual(['Routes by key', '3 copies of each'])
})
