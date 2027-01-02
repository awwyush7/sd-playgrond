import { describe, expect, test } from 'vitest'
import { formatRoute, parseRoute, type Route } from './route'

describe('routes', () => {
  const routes: Route[] = [
    { page: 'home' }, { page: 'drill', id: 'still-down' }, { page: 'build' }, { page: 'build', template: 'db-overload' },
    { page: 'build', graph: 'N4IgDg-abc' }, { page: 'progress' }, { page: 'how' }, { page: 'privacy' },
  ]
  test.each(routes)('a link to %o leads back to it', route => {
    expect(parseRoute(formatRoute(route).slice(1))).toEqual(route)
  })

  test('unknown drills, pages and templates fall back to something that exists', () => {
    expect(parseRoute('?drill=nope')).toEqual({ page: 'home' })
    expect(parseRoute('?view=nope')).toEqual({ page: 'home' })
    expect(parseRoute('?view=build&template=nope')).toEqual({ page: 'build' })
  })

  test('sign-in parameters from an email link do not change the page', () => {
    expect(parseRoute('?code=123')).toEqual({ page: 'home' })
  })
})
