import { create } from 'zustand'
import { readStorage, writeStorage } from '../utils/storage'

export interface SavedSystem {
  name: string      // also the key: saving under the same name replaces the older one
  savedAt: number
  data: string      // same format as the ?g= link
}

const KEY = 'sd-playground-saved'
const DRAFT_KEY = 'sd-playground-draft'
export const NAME_LIMIT = 80  // the accounts database has the same limit

function read(): SavedSystem[] {
  try {
    const value: unknown = JSON.parse(readStorage(KEY) ?? '[]')
    if (!Array.isArray(value)) return []
    return value
      .filter((v): v is SavedSystem => typeof v?.name === 'string' && v.name !== '' && typeof v.savedAt === 'number' && typeof v.data === 'string')
      .map(v => ({ ...v, name: v.name.slice(0, NAME_LIMIT) }))
  } catch { return [] }
}

interface SavedStore {
  systems: SavedSystem[]
  save: (name: string, data: string) => boolean  // false when the browser refused to store it
  remove: (name: string) => void
  setAll: (systems: SavedSystem[]) => boolean
}

export const useSavedStore = create<SavedStore>()((set, get) => ({
  systems: read(),
  save: (fullName, data) => {
    const name = fullName.slice(0, NAME_LIMIT)
    return get().setAll([{ name, savedAt: Date.now(), data }, ...get().systems.filter(s => s.name !== name)])
  },
  remove: name => { get().setAll(get().systems.filter(s => s.name !== name)) },
  setAll: systems => {
    set({ systems })
    return writeStorage(KEY, JSON.stringify(systems))
  },
}))

// The canvas as the user last left it, kept without asking
export const readDraft = () => readStorage(DRAFT_KEY)
export const writeDraft = (data: string | null) => writeStorage(DRAFT_KEY, data)
