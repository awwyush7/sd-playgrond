import { beforeEach, describe, expect, test, vi } from 'vitest'

// Two tabs are two copies of the module that share one localStorage
async function openTab() {
  vi.resetModules()
  const { useSavedStore, ...saved } = await import('./savedStore')
  const { useProgressStore } = await import('./progressStore')
  return { saved: () => useSavedStore.getState(), progress: () => useProgressStore.getState(), ...saved }
}

const contents = new Map<string, string>()
let full = false

beforeEach(() => {
  contents.clear()
  full = false
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => contents.get(k) ?? null,
    setItem: (k: string, v: string) => { if (full) throw new Error('full'); contents.set(k, v) },
    removeItem: (k: string) => { contents.delete(k) },
  })
})

describe('two open tabs', () => {
  test('both can save a system', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.saved().save('from A', '1')
    b.saved().save('from B', '2')
    expect(b.saved().systems.map(s => s.name)).toEqual(['from B', 'from A'])
    expect((await openTab()).saved().systems).toHaveLength(2)
  })

  test('a hint in one tab does not erase a solve in the other', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.progress().recordTest('slow-orders', true)
    b.progress().recordHints('still-down', 1)
    const fresh = (await openTab()).progress().progress
    expect(fresh['slow-orders'].solved).toBe(true)
    expect(fresh['still-down'].hints).toBe(1)
  })
})

test('when storage is full, the tab keeps working with its own copy', async () => {
  const tab = await openTab()
  tab.saved().save('first', '1')
  full = true
  expect(tab.saved().save('second', '2')).toBe(false)
  expect(tab.saved().save('third', '3')).toBe(false)
  expect(tab.saved().systems.map(s => s.name)).toEqual(['third', 'second', 'first'])
})

test('every save is a new version, even when the clock goes back', async () => {
  const tab = await openTab()
  vi.spyOn(Date, 'now').mockReturnValue(1000)
  tab.saved().save('a', '1')
  vi.mocked(Date.now).mockReturnValue(500)
  tab.saved().save('a', '2')
  expect(tab.saved().systems).toEqual([{ name: 'a', savedAt: 1001, data: '2' }])
  vi.restoreAllMocks()
})

test('rescued canvases never replace each other, and need no copy when they are already safe', async () => {
  const tab = await openTab()
  tab.writeDraft('mine')
  expect(tab.rescueDraft()).toBe('Earlier canvas')
  expect(tab.rescueDraft()).toBeNull()
  tab.writeDraft('mine, later')
  expect(tab.rescueDraft()).toBe('Earlier canvas 2')
  tab.writeDraft('from a link')
  tab.markOpened('from a link')
  expect(tab.rescueDraft()).toBeNull()
  expect(tab.saved().systems.map(s => s.data)).toEqual(['mine, later', 'mine'])
})

test('a long name is not cut in the middle of an emoji', async () => {
  const tab = await openTab()
  tab.saved().save('x'.repeat(79) + '🚀🚀', '1')
  expect(tab.saved().systems[0].name).toBe('x'.repeat(79) + '🚀')
})
