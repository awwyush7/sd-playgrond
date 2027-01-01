import { create } from 'zustand'
import { formatRoute, parseRoute, type Route } from '../app/route'

interface RouteStore {
  route: Route
  go: (route: Route) => void
  replace: (route: Route) => void  // changes the address without adding a step to the back button
}

function write(method: 'pushState' | 'replaceState', route: Route) {
  try {
    window.history[method](null, '', formatRoute(route))
  } catch { /* sandboxed frames refuse this; only the shareable link is lost */ }
}

export const useRouteStore = create<RouteStore>()(set => ({
  route: parseRoute(window.location.search),
  go: route => {
    write('pushState', route)
    set({ route })
    window.scrollTo(0, 0)
  },
  replace: route => {
    write('replaceState', route)
    set({ route })
  },
}))

window.addEventListener('popstate', () => useRouteStore.setState({ route: parseRoute(window.location.search) }))
