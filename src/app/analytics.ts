import { inject, pageview, type BeforeSendEvent } from '@vercel/analytics'
import type { Route } from './route'

/*
 * Vercel Web Analytics: page views, with no cookies and nothing that identifies a person.
 *
 * The free plan counts page views only, and its list of pages leaves out everything after the ? in an
 * address. Our pages live after the ?, so each view gets a name here, such as /drill/still-down. A
 * drill that is solved for the first time counts as a view of /drill/still-down/solved.
 *
 * The real address is never sent. A shared system (?g=) holds the whole design.
 */
const waiting: string[] = []  // names of the views that Vercel's script still has to send, oldest first
let last = ''

export function nameOf(route: Route): string {
  switch (route.page) {
    case 'home': return '/'
    case 'drill': return `/drill/${route.id}`
    case 'build': return route.graph ? '/build/shared' : route.template ? `/build/${route.template}` : '/build'
    case 'progress': return '/progress'
    case 'how': return '/how-it-works'
    case 'privacy': return '/privacy'
  }
}

// The script calls this for each view, in the order they were counted. A view without a name is not sent.
export function nameView(event: BeforeSendEvent): BeforeSendEvent | null {
  const name = waiting.shift()
  return name === undefined ? null : { ...event, url: new URL(name, event.url).href }
}

export function startAnalytics() {
  inject({ beforeSend: nameView, disableAutoTrack: true })
}

function count(name: string) {
  if (name === last) return
  last = name
  waiting.push(name)
  pageview({ path: name })
}

export function countPage(route: Route) {
  const name = nameOf(route)
  // The builder takes a template or a shared system out of the address once it is open. That is not a new view.
  if (name === '/build' && last.startsWith('/build/')) return
  count(name)
}

export function countSolve(drillId: string) {
  count(`/drill/${drillId}/solved`)
}
