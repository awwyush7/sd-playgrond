import type { Route } from '../../app/route'
import { useRouteStore } from '../../stores/routeStore'
import { AccountButton } from '../../account/AccountButton'
import { cn } from '../../utils/cn'
import { RouteLink } from './RouteLink'
import { ThemeButton } from './ThemeButton'

const LINKS: Array<{ label: string; to: Route; pages: Route['page'][] }> = [
  { label: 'Drills', to: { page: 'home' }, pages: ['home', 'drill'] },
  { label: 'Build', to: { page: 'build' }, pages: ['build'] },
  { label: 'Progress', to: { page: 'progress' }, pages: ['progress'] },
]

// `wide` is for the pages that fill the window. The others line up with their text.
export function SiteHeader({ wide = false, className }: { wide?: boolean; className?: string }) {
  const page = useRouteStore(s => s.route.page)
  return (
    <header className={cn('bg-panel flex-shrink-0', className)}>
      <div className={cn('flex items-center h-14 sm:h-[60px] px-4 min-[360px]:px-5', !wide && 'max-w-[1200px] mx-auto')}>
        <RouteLink to={{ page: 'home' }} className="flex items-center gap-2.5 mr-3.5 min-[360px]:mr-5 sm:mr-9 text-[16px] font-semibold whitespace-nowrap" aria-label="SD Playground">
          <Mark />
          <span className="max-sm:hidden">SD Playground</span>
        </RouteLink>
        <nav className="flex items-center gap-3 min-[360px]:gap-4 sm:gap-7 text-[15px] sm:text-[16px]">
          {LINKS.map(link => {
            const current = link.pages.includes(page)
            return (
              <RouteLink
                key={link.label} to={link.to} aria-current={current ? 'page' : undefined}
                className={cn('py-1 border-b-2', current ? 'border-ink' : 'border-transparent text-ink-2 hover:text-ink')}
              >
                {link.label}
              </RouteLink>
            )
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-3"><AccountButton /><ThemeButton /></div>
      </div>
    </header>
  )
}

const Mark = () => (
  <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M0 16h32" strokeWidth="4" className="stroke-ink" />
    <circle cx="16" cy="16" r="10.5" strokeWidth="2.5" className="fill-plate stroke-ink" />
    <circle cx="16" cy="16" r="5.5" className="fill-fail" />
  </svg>
)
