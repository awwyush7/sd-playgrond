import { NAME_LIMIT, shorten, type SavedSystem } from '../stores/savedStore'

// Which version of each system the account held at the last sync: name -> savedAt
export type Base = Record<string, number>

interface Plan {
  systems: SavedSystem[]  // what this browser should hold now
  upload: SavedSystem[]
  remove: string[]        // names to delete from the account
}

const OLDER = ' (older)'

/*
 * Three-way merge. Comparing both sides with the last sync tells who changed what, so "new here" and
 * "deleted there" are never confused, and it does not matter if the clocks of two devices disagree.
 * Clocks only choose which copy keeps the name when both sides changed the same system.
 */
export function mergeSystems(local: SavedSystem[], remote: SavedSystem[], base: Base): Plan {
  const here = new Map(local.map(s => [s.name, s]))
  const there = new Map(remote.map(s => [s.name, s]))
  const plan: Plan = { systems: [], upload: [], remove: [] }
  const keep = (system: SavedSystem, upload: boolean) => {
    plan.systems.push(system)
    if (upload) plan.upload.push(system)
  }

  for (const name of new Set([...here.keys(), ...there.keys()])) {
    const mine = here.get(name)
    const theirs = there.get(name)
    const known = Object.hasOwn(base, name) ? base[name] : null

    if (mine && theirs) {
      if (mine.data === theirs.data) keep(theirs, false)
      else if (mine.savedAt === known) keep(theirs, false)   // only changed on another device
      else if (theirs.savedAt === known) keep(mine, true)    // only changed here
      else {
        const [newer, older] = mine.savedAt > theirs.savedAt ? [mine, theirs] : [theirs, mine]
        keep(newer, newer === mine)
        let copy = shorten(name, NAME_LIMIT - OLDER.length) + OLDER
        for (let i = 2; here.has(copy) || there.has(copy); i++) copy = `${shorten(name, NAME_LIMIT - OLDER.length - 3)}${OLDER} ${i}`
        keep({ ...older, name: copy }, true)
      }
    } else if (mine) {
      if (mine.savedAt !== known) keep(mine, true)           // new or changed here, or else deleted elsewhere
    } else if (theirs) {
      if (theirs.savedAt === known) plan.remove.push(name)   // deleted here
      else keep(theirs, false)
    }
  }

  plan.systems.sort((a, b) => b.savedAt - a.savedAt)
  return plan
}
