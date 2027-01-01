import { inject, track, type BeforeSendEvent } from '@vercel/analytics'

// Vercel Web Analytics: page views, plus two events. No cookies and nothing that identifies a person.
// Only the page names in the query string are sent. A shared system (?g=) holds the whole design,
// so it is never sent, and neither is anything else in the address.
const KEPT_PARAMS = ['view', 'drill', 'template']

export function cleanUrl(url: string): string {
  const parsed = new URL(url)
  const kept = new URLSearchParams()
  for (const name of KEPT_PARAMS) {
    const value = parsed.searchParams.get(name)
    if (value !== null) kept.set(name, value)
  }
  if (parsed.searchParams.has('g')) kept.set('view', 'shared')
  const query = kept.toString()
  return `${parsed.origin}${parsed.pathname}${query ? `?${query}` : ''}`
}

export function cleanEvent(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: cleanUrl(event.url) }
}

export function startAnalytics() {
  inject({ beforeSend: cleanEvent })
}

export function trackDrillStart(drillId: string) {
  track('drill_start', { drill: drillId })
}

// `first` is false when the drill was already solved before, on this device or this account
export function trackDrillSolve(drillId: string, tries: number, first: boolean) {
  track('drill_solve', { drill: drillId, tries, first })
}
