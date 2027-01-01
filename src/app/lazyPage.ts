import { lazy, type ComponentType } from 'react'
import { readStorage } from '../utils/storage'

// Not a bug in the page: its code could not be fetched
export class PageLoadError extends Error {}

const RELOADED_KEY = 'sd-playground-reloaded-at'
const ONCE_PER_MS = 30_000

/*
 * A new version of the site removes the old files, so a tab that was open before cannot fetch the
 * next page any more. Loading the site again fixes that. If it was tried a moment ago, the cause is
 * something else, most likely the connection, and the user gets to see a message instead.
 */
export function lazyPage<P>(load: () => Promise<{ default: ComponentType<P> }>) {
  return lazy(() => load().catch((): Promise<never> => {
    if (navigator.onLine && Date.now() - Number(readStorage(RELOADED_KEY) ?? 0) > ONCE_PER_MS) {
      try {
        localStorage.setItem(RELOADED_KEY, String(Date.now()))
        window.location.reload()
        return new Promise(() => {})  // the page is on its way out
      } catch { /* without storage there is no telling if it was tried before */ }
    }
    throw new PageLoadError()
  }))
}
