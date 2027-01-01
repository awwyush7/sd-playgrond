import { expect, test } from 'vitest'
import { edge, node } from '../../drills/graph'
import { styleEdges } from './edgeStyles'

const nodes = [
  node('c', 'C', 0, 0, { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 100 }] }),
  node('a', 'A', 0, 0, { nodeType: 'service', latencyMs: 1, errorRate: 0 }),
  node('b', 'B', 0, 0, { nodeType: 'service', latencyMs: 1, errorRate: 0 }),
]
const edges = [edge('c', 'a'), edge('a', 'b')]
const widths = (traffic: Array<[string, number]>) => styleEdges(edges, nodes, new Map(), new Map(traffic), null).map(e => e.style?.strokeWidth)

test('lines are as thick as their traffic', () => {
  expect(widths([])).toEqual([2, 2])
  expect(widths([['c-a', 100], ['a-b', 300]])).toEqual([5, 15])
  expect(widths([['c-a', 100], ['a-b', 1]])).toEqual([5, 2])
  expect(widths([['c-a', 100], ['a-b', 100_000]])).toEqual([5, 18])
})

test('the line to a failing node is marked', () => {
  const metrics = new Map([['b', { throughput: 10, errorRate: 90, p99Latency: 1, queueDepth: 0, busy: 0, capacity: 1 }]])
  expect(styleEdges(edges, nodes, metrics, new Map(), null).map(e => e.className)).toEqual(['', 'is-failing'])
})

test('a link with a network delay says how long', () => {
  const styled = styleEdges([edge('c', 'a', 30), edge('a', 'b')], nodes, new Map(), new Map(), null)
  expect(styled.map(e => e.label)).toEqual(['30ms', undefined])
})
