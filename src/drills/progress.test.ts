import { describe, expect, test } from 'vitest'
import { describeSolve, mergeProgress, NOT_STARTED, readProgress } from './progress'

const solved = (solvedAt: number | null, tries = 1) => ({ ...NOT_STARTED, tries, solved: true, solvedAt })

describe('mergeProgress', () => {
  test('keeps drills from both sides', () => {
    expect(Object.keys(mergeProgress({ a: solved(1) }, { b: solved(2) }))).toEqual(['a', 'b'])
  })
  test('a solve beats any number of failed tries, from either side', () => {
    const tried = { ...NOT_STARTED, tries: 9 }
    expect(mergeProgress({ a: tried }, { a: solved(5) }).a.solved).toBe(true)
    expect(mergeProgress({ a: solved(5) }, { a: tried }).a.solved).toBe(true)
  })
  test('the earlier solve wins, and one without a date loses to one with a date', () => {
    expect(mergeProgress({ a: solved(9, 3) }, { a: solved(5, 1) }).a).toEqual(solved(5, 1))
    expect(mergeProgress({ a: solved(null) }, { a: solved(5) }).a.solvedAt).toBe(5)
    expect(mergeProgress({ a: solved(5) }, { a: solved(null) }).a.solvedAt).toBe(5)
  })
  test('merging twice changes nothing', () => {
    const a = { x: { ...NOT_STARTED, tries: 2 }, y: solved(3) }
    const b = { x: { ...NOT_STARTED, tries: 4, hints: 1 }, z: solved(1) }
    const once = mergeProgress(a, b)
    expect(mergeProgress(once, b)).toEqual(once)
    expect(mergeProgress(once, a)).toEqual(once)
  })
})

describe('readProgress', () => {
  test('keeps drills solved before this format existed', () => {
    expect(readProgress(null, '["slow-orders"]')['slow-orders'].solved).toBe(true)
  })
  test('broken or odd storage never throws', () => {
    expect(readProgress('{oops', 'oops')).toEqual({})
    expect(readProgress('[1]', '{"a":1}')).toEqual({})
    expect(readProgress('{"a":null,"b":{"tries":"x","solved":"yes"}}', null)).toEqual({ b: NOT_STARTED })
  })
})

test('describeSolve', () => {
  expect(describeSolve(solved(1))).toBe('on the first try, without hints')
  expect(describeSolve({ ...solved(1, 3), hints: 1 })).toBe('in 3 tries, with 1 hint')
  expect(describeSolve({ ...solved(1, 4), hints: 2, sawAnswer: true })).toBe('in 4 tries, after reading the answer')
  expect(describeSolve(solved(null, 0))).toBe('')
})
