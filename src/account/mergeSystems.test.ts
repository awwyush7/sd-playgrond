import { describe, expect, test } from 'vitest'
import { mergeSystems, type Base } from './mergeSystems'
import type { SavedSystem } from '../stores/savedStore'

const sys = (name: string, savedAt: number, data = `${name}@${savedAt}`) => ({ name, savedAt, data })
const baseOf = (systems: SavedSystem[]): Base => Object.fromEntries(systems.map(s => [s.name, s.savedAt]))
const names = (systems: SavedSystem[]) => systems.map(s => s.name).sort()

describe('mergeSystems', () => {
  test('the first sync joins both sides', () => {
    const plan = mergeSystems([sys('a', 1)], [sys('b', 2)], {})
    expect(names(plan.systems)).toEqual(['a', 'b'])
    expect(plan.upload).toEqual([sys('a', 1)])
  })

  test('two different systems with the same name are both kept', () => {
    const plan = mergeSystems([sys('a', 1)], [sys('a', 2)], {})
    expect(plan.systems).toEqual([sys('a', 2), { ...sys('a', 1), name: 'a (older)' }])
    expect(names(plan.upload)).toEqual(['a (older)'])
  })

  test('the copy gets a free name', () => {
    const plan = mergeSystems([sys('a', 1), sys('a (older)', 1)], [sys('a', 2)], {})
    expect(names(plan.systems)).toEqual(['a', 'a (older)', 'a (older) 2'])
  })

  test('the same work on both sides is not a conflict', () => {
    expect(mergeSystems([sys('a', 1, 'x')], [sys('a', 2, 'x')], {})).toEqual({ systems: [sys('a', 2, 'x')], upload: [], remove: [] })
  })

  test('a change on one side wins, whatever the clocks say', () => {
    expect(mergeSystems([sys('a', 5)], [sys('a', 900)], { a: 900 })).toEqual({ systems: [sys('a', 5)], upload: [sys('a', 5)], remove: [] })
    expect(mergeSystems([sys('a', 900)], [sys('a', 5)], { a: 900 })).toEqual({ systems: [sys('a', 5)], upload: [], remove: [] })
  })

  test('a deletion travels in both directions', () => {
    expect(mergeSystems([sys('a', 900)], [], { a: 900 })).toEqual({ systems: [], upload: [], remove: [] })
    expect(mergeSystems([], [sys('a', 900)], { a: 900 })).toEqual({ systems: [], upload: [], remove: ['a'] })
  })

  test('a change beats a deletion on the other side', () => {
    expect(mergeSystems([sys('a', 2)], [], { a: 1 }).upload).toEqual([sys('a', 2)])
    expect(mergeSystems([], [sys('a', 2)], { a: 1 })).toEqual({ systems: [sys('a', 2)], upload: [], remove: [] })
  })

  test('a system that never reached the account is never taken for a deleted one', () => {
    expect(mergeSystems([sys('a', 1)], [], { b: 500 }).upload).toEqual([sys('a', 1)])
  })

  test('names that objects already have are nothing special', () => {
    expect(mergeSystems([sys('constructor', 1)], [], {}).upload).toHaveLength(1)
  })

  test('syncing again right away changes nothing', () => {
    const first = mergeSystems([sys('a', 1), sys('c', 3)], [sys('a', 2), sys('b', 2)], {})
    expect(mergeSystems(first.systems, first.systems, baseOf(first.systems))).toEqual({ systems: first.systems, upload: [], remove: [] })
    expect(mergeSystems(first.systems, first.systems, {})).toEqual({ systems: first.systems, upload: [], remove: [] })
  })
})
