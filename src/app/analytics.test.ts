import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Route } from './route'

// A stand-in for Vercel's script. It sees the real address, as the real one does, and may load late.
const ADDRESS = 'https://www.playwithsd.com/?g=N4IgdghgtgpiBcIDCBXAzgFwPYCcQBoQATCNSAWjCAE'
type Event = { type: 'pageview'; url: string }
let beforeSend: (event: Event) => Event | null
let loaded: boolean
let early: Array<() => void>
let sent: string[]

const view = () => {
  const event = beforeSend({ type: 'pageview', url: ADDRESS })
  if (event) sent.push(event.url)
}
const load = () => { loaded = true; early.forEach(run => run()); early = [] }

vi.mock('@vercel/analytics', () => ({
  inject: (options: { beforeSend: typeof beforeSend }) => { beforeSend = options.beforeSend },
  pageview: () => { if (loaded) view(); else early.push(view) },
}))

const contents = new Map<string, string>()

beforeEach(() => {
  vi.resetModules()
  ;[loaded, early, sent] = [true, [], []]
  contents.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => contents.get(k) ?? null,
    setItem: (k: string, v: string) => { contents.set(k, v) },
    removeItem: (k: string) => { contents.delete(k) },
  })
})

async function start() {
  const analytics = await import('./analytics')
  analytics.startAnalytics()
  return analytics
}
const site = (...pages: string[]) => pages.map(page => `https://www.playwithsd.com${page}`)

describe('page views', () => {
  test.each<[Route, string]>([
    [{ page: 'home' }, '/'],
    [{ page: 'drill', id: 'still-down' }, '/drill/still-down'],
    [{ page: 'build' }, '/build'],
    [{ page: 'build', template: 'db-overload' }, '/build/db-overload'],
    [{ page: 'progress' }, '/progress'],
    [{ page: 'how' }, '/how-it-works'],
    [{ page: 'privacy' }, '/privacy'],
  ])('%o is counted under its own name', async (route, name) => {
    const { countPage } = await start()
    countPage(route)
    expect(sent).toEqual(site(name))
  })

  test('a shared system is never sent, only that one was opened', async () => {
    const { countPage } = await start()
    countPage({ page: 'build', graph: 'N4IgdghgtgpiBcIDCBXAzgFwPYCcQBoQATCNSAWjCAE' })
    countPage({ page: 'build' })  // the builder takes the system out of the address once it is open
    expect(sent).toEqual(site('/build/shared'))
  })

  test('a view that was not counted here is not sent, because it would carry the real address', async () => {
    await start()
    view()
    expect(sent).toEqual([])
  })

  test('the same page is counted once in a row, and again after another page', async () => {
    const { countPage } = await start()
    countPage({ page: 'home' })
    countPage({ page: 'home' })
    countPage({ page: 'progress' })
    countPage({ page: 'home' })
    expect(sent).toEqual(site('/', '/progress', '/'))
  })

  test('views from before the script has loaded keep their own names', async () => {
    loaded = false
    const { countPage, countSolve } = await start()
    countPage({ page: 'home' })
    countPage({ page: 'drill', id: 'still-down' })
    countSolve('still-down')
    expect(sent).toEqual([])
    load()
    expect(sent).toEqual(site('/', '/drill/still-down', '/drill/still-down/solved'))
  })
})

describe('solved drills', () => {
  async function openDrill() {
    await start()
    const { useDrillStore } = await import('../stores/drillStore')
    const { findDrill } = await import('../drills')
    useDrillStore.getState().open(findDrill('still-down')!)
    return useDrillStore
  }

  test('a test that fails is not counted, and the first one that passes is', async () => {
    const store = await openDrill()
    await store.getState().test()
    expect(sent).toEqual([])
    store.getState().setKnob('budget', 10)
    await store.getState().test()
    expect(sent).toEqual(site('/drill/still-down/solved'))
    store.getState().close()
  })

  test('solving it again is not counted', async () => {
    contents.set('sd-playground-progress', JSON.stringify({ 'still-down': { tries: 2, hints: 0, sawAnswer: false, solved: true, solvedAt: 1 } }))
    const store = await openDrill()
    store.getState().setKnob('budget', 10)
    await store.getState().test()
    expect(store.getState().attempts[0].verdict.passed).toBe(true)
    expect(sent).toEqual([])
    store.getState().close()
  })
})
