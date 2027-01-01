import { create } from 'zustand'
import { readStorage, sharedValue, writeStorage } from '../utils/storage'

export interface SavedSystem {
  name: string      // also the key: saving under the same name replaces the older one
  savedAt: number   // also the version: it is different after every save
  data: string      // same format as the ?g= link
}

export const NAME_LIMIT = 80  // the accounts database has the same limit

// Counts whole characters, so an emoji is never cut in half
export const shorten = (name: string, limit = NAME_LIMIT) => Array.from(name).slice(0, limit).join('')

function parse(raw: string | null): SavedSystem[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(value)) return []
    return value
      .filter((v): v is SavedSystem => typeof v?.name === 'string' && v.name !== '' && typeof v.savedAt === 'number' && typeof v.data === 'string')
      .map(({ name, savedAt, data }) => ({ name: shorten(name), savedAt, data }))
  } catch { return [] }
}

const shared = sharedValue('sd-playground-saved', parse)

interface SavedStore {
  systems: SavedSystem[]
  save: (name: string, data: string) => boolean  // false when the browser refused to store it
  saveCopy: (name: string, data: string) => string | null  // never replaces anything; returns the name it got
  remove: (name: string) => void
  change: (change: (systems: SavedSystem[]) => SavedSystem[]) => boolean
}

export const useSavedStore = create<SavedStore>()((set, get) => ({
  systems: shared.get(),

  save: (fullName, data) => get().change(systems => {
    const name = shorten(fullName)
    const older = systems.find(s => s.name === name)
    const savedAt = Math.max(Date.now(), (older?.savedAt ?? 0) + 1)  // moves on even if the clock went back
    return [{ name, savedAt, data }, ...systems.filter(s => s !== older)]
  }),

  saveCopy: (base, data) => {
    const taken = shared.get()
    if (taken.some(s => s.data === data)) return null  // nothing would be lost
    let name = base
    for (let i = 2; taken.some(s => s.name === name); i++) name = `${base} ${i}`
    get().save(name, data)
    return name
  },

  remove: name => { get().change(systems => systems.filter(s => s.name !== name)) },

  change: change => {
    const systems = change(shared.get())
    const stored = shared.set(systems)
    set({ systems })
    return stored
  },
}))

shared.onChangeInOtherTab(systems => useSavedStore.setState({ systems }))

// The canvas as the user last left it, kept without asking
const DRAFT_KEY = 'sd-playground-draft'
const OPENED_KEY = 'sd-playground-draft-opened'

export const readDraft = () => readStorage(DRAFT_KEY)
export const writeDraft = (data: string | null) => writeStorage(DRAFT_KEY, data)

// What a link or an example put on the canvas. While the draft still equals it, it is not the user's own work.
export const markOpened = (data: string | null) => writeStorage(OPENED_KEY, data)
export const isOwnWork = (data: string) => data !== readStorage(OPENED_KEY)

// Keeps the draft as a saved system, for moments when the canvas is about to be replaced
export function rescueDraft(): string | null {
  const draft = readDraft()
  return draft && isOwnWork(draft) ? useSavedStore.getState().saveCopy('Earlier canvas', draft) : null
}
