import { expect, test } from 'vitest'
import { nodeState } from './nodeState'

const metrics = { throughput: 50, errorRate: 0, p99Latency: 10, queueDepth: 0, busy: 1, capacity: 10 }

test('nodeState', () => {
  expect(nodeState(undefined)).toBe('idle')
  expect(nodeState({ ...metrics, throughput: 0, busy: 0 })).toBe('idle')
  expect(nodeState(metrics)).toBe('ok')
  expect(nodeState({ ...metrics, errorRate: 0.5 })).toBe('ok')
  expect(nodeState({ ...metrics, errorRate: 4 })).toBe('strained')
  expect(nodeState({ ...metrics, busy: 10, queueDepth: 5 })).toBe('strained')
  expect(nodeState({ ...metrics, busy: 10, queueDepth: 5, errorRate: 40 })).toBe('failing')
  expect(nodeState({ ...metrics, throughput: 0, busy: 3 })).toBe('ok')  // working, but nothing finished yet
})
