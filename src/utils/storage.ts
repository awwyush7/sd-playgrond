// Storage can be blocked, full or cleared at any time. Nothing in the app may depend on it working.
export function readStorage(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

export function writeStorage(key: string, value: string | null): boolean {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
    return true
  } catch { return false }
}

/*
 * A value that all open tabs share. Storage holds the truth, so every change starts from what is
 * stored now and not from what this tab read earlier. Otherwise two tabs erase each other's work.
 * If the browser refuses to store it, this tab goes on with its own copy.
 */
export function sharedValue<T>(key: string, parse: (raw: string | null) => T) {
  let stored = true
  let own = parse(readStorage(key))
  const get = () => (stored ? parse(readStorage(key)) : own)
  return {
    get,
    set(value: T): boolean {
      own = value
      stored = writeStorage(key, JSON.stringify(value))
      return stored
    },
    onChangeInOtherTab(listener: (value: T) => void) {
      if (typeof window === 'undefined') return
      window.addEventListener('storage', e => { if (e.key === key || e.key === null) listener(get()) })
    },
  }
}
