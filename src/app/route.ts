import { findDrill } from '../drills'
import { TEMPLATES } from '../data/templateList'

// Pages live in the query string, so the site works on any static host without rewrite rules,
// and links shared before these pages existed (?drill= and ?g=) keep working.
export type Route =
  | { page: 'home' }
  | { page: 'drill'; id: string }
  | { page: 'build'; graph?: string; template?: string }
  | { page: 'progress' }
  | { page: 'how' }
  | { page: 'privacy' }

export function parseRoute(search: string): Route {
  const params = new URLSearchParams(search)
  const graph = params.get('g')
  if (graph) return { page: 'build', graph }

  const drill = findDrill(params.get('drill'))
  if (drill) return { page: 'drill', id: drill.id }

  switch (params.get('view')) {
    case 'build': {
      const template = TEMPLATES.find(t => t.id === params.get('template'))?.id
      return template ? { page: 'build', template } : { page: 'build' }
    }
    case 'progress': return { page: 'progress' }
    case 'how-it-works': return { page: 'how' }
    case 'privacy': return { page: 'privacy' }
    default: return { page: 'home' }
  }
}

export function formatRoute(route: Route): string {
  switch (route.page) {
    case 'home': return '/'
    case 'drill': return `/?drill=${route.id}`
    case 'build':
      if (route.graph) return `/?g=${route.graph}`
      return route.template ? `/?view=build&template=${route.template}` : '/?view=build'
    case 'progress': return '/?view=progress'
    case 'how': return '/?view=how-it-works'
    case 'privacy': return '/?view=privacy'
  }
}

export function titleOf(route: Route): string {
  switch (route.page) {
    case 'home': return 'SD Playground: fix a failing system'
    case 'drill': return `${findDrill(route.id)?.title ?? 'Drill'} | SD Playground`
    case 'build': return 'Build a system | SD Playground'
    case 'progress': return 'Your progress | SD Playground'
    case 'how': return 'How it works | SD Playground'
    case 'privacy': return 'Privacy | SD Playground'
  }
}
