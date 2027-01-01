import { describe, expect, test } from 'vitest'
import { mergeSystems } from './mergeSystems'

const sys = (name: string, savedAt: number, data = `${name}@${savedAt}`) => ({ name, savedAt, data })
const merge = (input: Partial<Parameters<typeof mergeSystems>[0]>) =>
  mergeSystems({ local: [], remote: [], syncedAt: 100, deletions: [], ...input })

describe('mergeSystems', () => {
  test('a first sync joins both sides', () => {
    const plan = merge({ local: [sys('a', 1)], remote: [sys('b', 2)], syncedAt: 0 })
    expect(plan.systems.map(s => s.name)).toEqual(['b', 'a'])
    expect(plan.upload).toEqual([sys('a', 1)])
  })

  test('a first sync never loses work when two different systems share a name', () => {
    const plan = merge({ local: [sys('a', 1)], remote: [sys('a', 2)], syncedAt: 0 })
    expect(plan.systems).toEqual([sys('a', 2), { ...sys('a', 1), name: 'a (older)' }])
    expect(plan.upload.map(s => s.name)).toEqual(['a (older)'])
  })

  test('later on, the newest version of a system wins', () => {
    expect(merge({ local: [sys('a', 150)], remote: [sys('a', 120)] })).toEqual({ systems: [sys('a', 150)], upload: [sys('a', 150)], remove: [] })
    expect(merge({ local: [sys('a', 50)], remote: [sys('a', 120)] })).toEqual({ systems: [sys('a', 120)], upload: [], remove: [] })
  })

  test('a system deleted on another device goes away here too', () => {
    expect(merge({ local: [sys('a', 50)] })).toEqual({ systems: [], upload: [], remove: [] })
  })

  test('a system saved here while offline is kept and uploaded', () => {
    expect(merge({ local: [sys('a', 150)] }).upload).toEqual([sys('a', 150)])
  })

  test('a deletion here reaches the account, unless it was saved again elsewhere afterwards', () => {
    expect(merge({ remote: [sys('a', 50)], deletions: [{ name: 'a', at: 150 }] })).toEqual({ systems: [], upload: [], remove: ['a'] })
    expect(merge({ remote: [sys('a', 200)], deletions: [{ name: 'a', at: 150 }] }).systems).toEqual([sys('a', 200)])
  })

  test('syncing again right away changes nothing', () => {
    const first = merge({ local: [sys('a', 1), sys('c', 3)], remote: [sys('a', 2), sys('b', 2)], syncedAt: 0 })
    const second = merge({ local: first.systems, remote: first.systems, syncedAt: 200 })
    expect(second).toEqual({ systems: first.systems, upload: [], remove: [] })
  })
})
