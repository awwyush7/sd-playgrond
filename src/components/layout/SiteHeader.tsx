import type { Route } from '../../app/route'
import { useRouteStore } from '../../stores/routeStore'
import { AccountButton } from '../../account/AccountButton'
import { RouteLink } from './RouteLink'

const LINKS: Array<{ label: string; to: Route; pages: Route['page'][] }> = [
  { label: 'Drills', to: { page: 'home' }, pages: ['home', 'drill'] },
  { label: 'Build', to: { page: 'build' }, pages: ['build'] },
  { label: 'Progress', to: { page: 'progress' }, pages: ['progress'] },
]

export function SiteHeader({ className = '' }: { className?: string }) {
  const page = useRouteStore(s => s.route.page)
  return (
    <header className={`flex items-center h-12 px-4 sm:px-5 border-b border-white/10 bg-[#0e0f12] flex-shrink-0 ${className}`}>
      <RouteLink to={{ page: 'home' }} className="text-[14px] font-semibold text-white mr-4 sm:mr-7 whitespace-nowrap">
        <span className="max-sm:hidden">SD Playground</span>
        <span className="sm:hidden" aria-label="SD Playground">SD</span>
      </RouteLink>
      <nav className="flex items-center gap-4 sm:gap-6 h-full text-[14px]">
        {LINKS.map(link => {
          const current = link.pages.includes(page)
          return (
            <RouteLink
              key={link.label} to={link.to} aria-current={current ? 'page' : undefined}
              className={`h-full flex items-center border-b-2 -mb-px ${current ? 'text-white border-white' : 'text-white/60 border-transparent hover:text-white'}`}
            >
              {link.label}
            </RouteLink>
          )
        })}
      </nav>
      <div className="ml-auto"><AccountButton /></div>
    </header>
  )
}
