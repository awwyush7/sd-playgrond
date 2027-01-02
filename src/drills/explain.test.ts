import { describe, expect, test } from 'vitest'
import { explainAttempt } from './explain'
import type { Drill, Pattern } from './types'

const turn = (result: string, when: Pattern | Pattern[]) => ({ tried: result, result, when, example: {}, failsOn: [] })

const drillWith = (...turns: ReturnType<typeof turn>[]) => ({
  knobs: [
    { kind: 'number', id: 'timeout', initial: 1000, min: 100, max: 3000, step: 100 },
    { kind: 'number', id: 'outer', initial: 600, min: 100, max: 3000, step: 100 },
    { kind: 'choice', id: 'mode', initial: 'off', options: [{ value: 'off', label: '' }, { value: 'on', label: '' }] },
  ],
  debrief: { traps: turns.slice(0, 1) },
  wrongTurns: turns.slice(1),
}) as unknown as Drill

const start = { timeout: 1000, outer: 600, mode: 'off' }
const applies = (when: Pattern | Pattern[], changes: object) => explainAttempt(drillWith(turn('reason', when)), { ...start, ...changes }).length === 1

describe('when a reason applies', () => {
  test('up and down are compared with the value the drill starts with', () => {
    expect([900, 1000, 1100].map(timeout => applies({ timeout: 'up' }, { timeout }))).toEqual([false, false, true])
    expect([900, 1000, 1100].map(timeout => applies({ timeout: 'down' }, { timeout }))).toEqual([true, false, false])
  })

  test('a range includes both ends, and a single value must be exact', () => {
    expect([100, 200, 400, 500].map(timeout => applies({ timeout: [200, 400] }, { timeout }))).toEqual([false, true, true, false])
    expect([200, 300].map(timeout => applies({ timeout: 300 }, { timeout }))).toEqual([false, true])
    expect(['off', 'on'].map(mode => applies({ mode: 'on' }, { mode }))).toEqual([false, true])
  })

  test('two settings can be compared with each other', () => {
    expect([500, 600, 700].map(timeout => applies({ outer: { above: 'timeout' } }, { timeout }))).toEqual([true, false, false])
    expect([500, 600, 700].map(timeout => applies({ outer: { atMost: 'timeout' } }, { timeout }))).toEqual([false, true, true])
  })

  test('every condition of a pattern must hold, and one pattern of a list is enough', () => {
    expect(applies({ timeout: 'up', mode: 'on' }, { timeout: 2000 })).toBe(false)
    expect(applies({ timeout: 'up', mode: 'on' }, { timeout: 2000, mode: 'on' })).toBe(true)
    expect(applies([{ timeout: 'up' }, { mode: 'on' }], { mode: 'on' })).toBe(true)
  })

  test('a setting that is not named can have any value', () => {
    expect(applies({ timeout: 'up' }, { timeout: 2000, outer: 100, mode: 'on' })).toBe(true)
  })
})

test('the tempting wrong fixes come first, and at most two reasons are given', () => {
  const drill = drillWith(turn('first', { timeout: 'up' }), turn('second', { outer: 'up' }), turn('third', { mode: 'on' }))
  expect(explainAttempt(drill, { timeout: 2000, outer: 700, mode: 'on' })).toEqual(['first', 'second'])
  expect(explainAttempt(drill, { ...start, mode: 'on' })).toEqual(['third'])
})

test('a mix that no reason fits gets none, which is better than a wrong one', () => {
  expect(explainAttempt(drillWith(turn('reason', { timeout: 'up' })), { ...start, mode: 'on' })).toEqual([])
})
