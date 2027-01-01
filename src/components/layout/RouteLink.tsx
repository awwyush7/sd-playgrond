import type { ComponentProps } from 'react'
import { formatRoute, type Route } from '../../app/route'
import { useRouteStore } from '../../stores/routeStore'

// A real link, so it can be opened in a new tab or copied. A plain click stays in the app.
export function RouteLink({ to, onClick, ...props }: { to: Route } & Omit<ComponentProps<'a'>, 'href'>) {
  const go = useRouteStore(s => s.go)
  return (
    <a
      {...props}
      href={formatRoute(to)}
      onClick={e => {
        onClick?.(e)
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        go(to)
      }}
    />
  )
}
