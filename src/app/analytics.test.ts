import { beforeEach, describe, expect, test, vi } from 'vitest'

const track = vi.fn()
vi.mock('@vercel/analytics', () => ({ inject: vi.fn(), track: (...args: unknown[]) => track(...args) }))

const { cleanEvent, cleanUrl } = await import('./analytics')

describe('what is sent', () => {
  test('page names are kept', () => {
    expect(cleanUrl('https://www.playwithsd.com/?drill=still-down')).toBe('https://www.playwithsd.com/?drill=still-down')
    expect(cleanUrl('https://www.playwithsd.com/?view=build&template=url-shortener')).toBe('https://www.playwithsd.com/?view=build&template=url-shortener')
    expect(cleanUrl('https://www.playwithsd.com/')).toBe('https://www.playwithsd.com/')
  })

  test('a shared system is never sent, only that one was opened', () => {
    const url = cleanUrl('https://www.playwithsd.com/?g=N4IgdghgtgpiBcIDCBXAzgFwPYCcQBoQATCNSAWjCAE')
    expect(url).toBe('https://www.playwithsd.com/?view=shared')
    expect(url).not.toContain('N4Ig')
  })

  test('anything else in the address is dropped', () => {
    expect(cleanUrl('https://www.playwithsd.com/?view=progress&utm_source=x&email=a%40b.c#top'))
      .toBe('https://www.playwithsd.com/?view=progress')
  })

  test('events are cleaned the same way', () => {
    expect(cleanEvent({ type: 'event', url: 'https://x.dev/?g=abc&drill=still-down' }))
      .toEqual({ type: 'event', url: 'https://x.dev/?drill=still-down&view=shared' })
  })
})

describe('drill events', () => {
  const contents = new Map<string, string>()

  beforeEach(() => {
    vi.resetModules()
    contents.clear()
    track.mockClear()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => contents.get(k) ?? null,
      setItem: (k: string, v: string) => { contents.set(k, v) },
      removeItem: (k: string) => { contents.delete(k) },
    })
  })

  async function openDrill() {
    const { useDrillStore } = await import('../stores/drillStore')
    const { findDrill } = await import('../drills')
    const drill = findDrill('still-down')!
    useDrillStore.getState().open(drill)
    return useDrillStore
  }

  test('opening a drill sends drill_start', async () => {
    const store = await openDrill()
    expect(track).toHaveBeenCalledWith('drill_start', { drill: 'still-down' })
    store.getState().close()
  })

  test('a failed test sends nothing, the first pass sends drill_solve with every try', async () => {
    const store = await openDrill()
    track.mockClear()
    await store.getState().test()
    expect(track).not.toHaveBeenCalled()

    store.getState().setKnob('budget', 10)
    await store.getState().test()
    expect(track).toHaveBeenCalledWith('drill_solve', { drill: 'still-down', tries: 2, first: true })
    store.getState().close()
  })

  test('solving it again is sent as a repeat', async () => {
    const store = await openDrill()
    store.getState().setKnob('budget', 10)
    await store.getState().test()
    store.getState().close()

    await openDrill()
    track.mockClear()
    store.getState().setKnob('budget', 20)
    await store.getState().test()
    expect(track).toHaveBeenCalledWith('drill_solve', { drill: 'still-down', tries: 1, first: false })
    store.getState().close()
  }, 20_000)
})
