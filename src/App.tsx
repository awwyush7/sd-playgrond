import { Suspense, useEffect } from 'react'
import { countPage } from './app/analytics'
import { lazyPage } from './app/lazyPage'
import { titleOf } from './app/route'
import { findDrill } from './drills'
import { HomePage } from './pages/HomePage'
import { HowPage } from './pages/HowPage'
import { PrivacyPage } from './pages/PrivacyPage'
import { ProgressPage } from './pages/ProgressPage'
import { useRouteStore } from './stores/routeStore'

// The canvas library is most of the code, and these two pages are the only ones that need it
const DrillPage = lazyPage(() => import('./pages/DrillPage'))
const BuildPage = lazyPage(() => import('./pages/BuildPage'))

function App() {
  const route = useRouteStore(s => s.route)
  useEffect(() => {
    document.title = titleOf(route)
    countPage(route)
  }, [route])
  return <Suspense fallback={<p className="p-6 text-[14px] text-ink-3">Loading…</p>}>{pageFor(route)}</Suspense>
}

function pageFor(route: ReturnType<typeof useRouteStore.getState>['route']) {
  switch (route.page) {
    case 'home': return <HomePage />
    case 'drill': return <DrillPage drill={findDrill(route.id)!} />
    case 'build': return <BuildPage />
    case 'progress': return <ProgressPage />
    case 'how': return <HowPage />
    case 'privacy': return <PrivacyPage />
  }
}

export default App
