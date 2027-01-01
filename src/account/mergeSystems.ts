import { NAME_LIMIT, type SavedSystem } from '../stores/savedStore'

export interface Deletion { name: string; at: number }

interface Input {
  local: SavedSystem[]
  remote: SavedSystem[]
  syncedAt: number       // when this browser last synced with this account; 0 = never
  deletions: Deletion[]  // removed in this browser since then
}

interface Plan {
  systems: SavedSystem[]  // what this browser should hold now
  upload: SavedSystem[]
  remove: string[]        // names to delete from the account
}

const OLDER = ' (older)'

export function mergeSystems({ local, remote, syncedAt, deletions }: Input): Plan {
  const here = new Map(local.map(s => [s.name, s]))
  const there = new Map(remote.map(s => [s.name, s]))
  const plan: Plan = { systems: [], upload: [], remove: [] }
  const keep = (system: SavedSystem, upload: boolean) => {
    plan.systems.push(system)
    if (upload) plan.upload.push(system)
  }

  for (const mine of here.values()) {
    const theirs = there.get(mine.name)
    if (!theirs) {
      // Saved here since the last sync, or else it was deleted on another device
      if (mine.savedAt > syncedAt) keep(mine, true)
      continue
    }
    const mineIsNewer = mine.savedAt > theirs.savedAt
    keep(mineIsNewer ? mine : theirs, mineIsNewer)

    // The first time a browser meets an account, equal names are a coincidence, so both are kept
    if (syncedAt === 0 && mine.data !== theirs.data) {
      const older = mineIsNewer ? theirs : mine
      const name = mine.name.slice(0, NAME_LIMIT - OLDER.length) + OLDER
      if (!here.has(name) && !there.has(name)) keep({ ...older, name }, true)
    }
  }

  for (const theirs of there.values()) {
    if (here.has(theirs.name)) continue
    const deletion = deletions.find(d => d.name === theirs.name)
    if (deletion && deletion.at >= theirs.savedAt) plan.remove.push(theirs.name)
    else keep(theirs, false)
  }

  plan.systems.sort((a, b) => b.savedAt - a.savedAt)
  return plan
}
