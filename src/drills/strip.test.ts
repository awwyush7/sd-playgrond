import { expect, test } from 'vitest'
import { stripOf } from './strip'

const goal = { minSuccessPct: 99, maxP99Ms: 100 }
const second = (at: number, n: number, latency: number, failed = 0) =>
  Array.from({ length: n }, (_, i) => ({ startedAt: at * 1000 + i, latency, ok: i >= failed }))

test('the size follows the wait, and red seconds are negative', () => {
  const strip = stripOf([...second(0, 100, 100), ...second(1, 100, 50), ...second(2, 100, 400), ...second(3, 100, 1e9)], goal)
  expect(strip.slice(0, 5)).toEqual([10, 8, -14, -20, 0])
  expect(strip).toHaveLength(60)
})

test('failures count even when they are fast', () => {
  expect(stripOf(second(0, 100, 5, 40), goal)[0]).toBeLessThan(0)
})

test('one unlucky request does not paint a second red', () => {
  expect(stripOf([...second(0, 99, 10), ...second(0, 1, 900)], goal)[0]).toBeGreaterThan(0)
  expect(stripOf(second(0, 100, 10, 2), goal)[0]).toBeGreaterThan(0)
})

test('requests after the minute are left out', () => {
  expect(stripOf(second(61, 10, 5), goal).every(v => v === 0)).toBe(true)
})
