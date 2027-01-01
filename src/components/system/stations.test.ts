import { expect, test } from 'vitest'
import { DRILLS, findDrill } from '../../drills'
import { boardOf } from './stations'

const board = (id: string) => { const { nodes, edges } = findDrill(id)!.graph; return boardOf(nodes, edges, new Map(), new Map()) }

test('a chain is one row', () => {
  const { columns, rows, stations } = board('still-down')
  expect([columns, rows]).toEqual([4, 1])
  expect(stations.map(s => [s.column, s.row])).toEqual([[0, 0], [1, 0], [2, 0], [3, 0]])
})

test('a stack gets its own rows, and the others are centered next to it', () => {
  const { columns, rows, stations } = board('quiet-shards')
  expect([columns, rows]).toEqual([4, 4])
  expect(stations.map(s => s.row)).toEqual([1.5, 1.5, 1.5, 0, 1, 2, 3])
})

test('a failing station says that it fails, even when many requests are waiting', () => {
  const { nodes, edges } = findDrill('still-down')!.graph
  const metrics = { throughput: 400, errorRate: 41, p99Latency: 4000, queueDepth: 998, busy: 10, capacity: 10 }
  const noteFor = (change: object) => boardOf(nodes, edges, new Map([['payments', { ...metrics, ...change }]]), new Map()).stations.find(s => s.id === 'payments')!.note
  expect(noteFor({})).toBe('41% fail')
  expect(noteFor({ errorRate: 2 })).toBe('998 waiting')
  expect(noteFor({ errorRate: 2, queueDepth: 0 })).toBe('2% fail')
})

test.each(DRILLS)('$id fits on a phone', ({ id }) => {
  expect(board(id).columns).toBeLessThanOrEqual(4)
  expect(board(id).rows).toBeLessThanOrEqual(4)
})
