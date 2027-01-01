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

test.each(DRILLS)('$id fits on a phone', ({ id }) => {
  expect(board(id).columns).toBeLessThanOrEqual(4)
  expect(board(id).rows).toBeLessThanOrEqual(4)
})
