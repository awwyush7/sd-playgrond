import { createClient, type Session } from '@supabase/supabase-js'
import { mergeProgress, type DrillProgress, type Progress } from '../drills/progress'
import { useProgressStore } from '../stores/progressStore'
import { isOwnWork, markOpened, readDraft, rescueDraft, useSavedStore, writeDraft, type SavedSystem } from '../stores/savedStore'
import { readStorage, writeStorage } from '../utils/storage'
import { useAccountStore, type Provider } from './accountStore'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import { mergeSystems, type Base } from './mergeSystems'

/*
 * The browser always works on its own copy. Signing in adds a sync: read the account, merge, write
 * back what the account does not have yet. A failed sync loses nothing and is tried again later.
 */

const LINK_KEY = 'sd-playground-account'
const SYNC_DELAY_MS = 1500
const DRILL_ID = /^[a-z0-9-]{1,60}$/  // the same rule as in the database

const supabase = createClient(SUPABASE_URL!, SUPABASE_KEY!)

// Which account the data in this browser belongs to, and what that account held at the last sync.
// It outlives the session, so work done after a session ran out still finds its way.
interface Link { userId: string; name: string; systems: Base; progress: string }

function readLink(): Link | null {
  try {
    const link = JSON.parse(readStorage(LINK_KEY) ?? 'null') as Link | null
    return link && typeof link.userId === 'string' && typeof link.systems === 'object' ? link : null
  } catch { return null }
}

const writeLink = (link: Link | null) => writeStorage(LINK_KEY, link && JSON.stringify(link))

let userId: string | null = null
let applying = false  // true while a sync writes to the stores, so that it does not trigger another one
let running: Promise<boolean> | null = null
let again = false
let timer: ReturnType<typeof setTimeout> | undefined

// ── Starting and ending a session ──────────────────────────────────────────

export function start() {
  const problem = new URLSearchParams(window.location.hash.slice(1)).get('error_description')
  if (problem) {
    useAccountStore.setState({ notice: problem, dialogOpen: true })
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }

  // Supabase holds a lock while this callback runs, so the work has to start after it returns
  supabase.auth.onAuthStateChange((_event, session) => { setTimeout(() => enter(session), 0) })
  useProgressStore.subscribe(scheduleSync)
  useSavedStore.subscribe(scheduleSync)
  window.addEventListener('online', scheduleSync)
}

function enter(session: Session | null) {
  const before = userId
  const next = session?.user.id ?? null
  if (next !== null && next === before) return  // only the token was refreshed

  // Someone signed out, or switched accounts, in another tab. Nothing of theirs may stay in the
  // memory of this tab, and loading the page again is the one sure way to drop all of it.
  if (before !== null && readLink()?.userId !== before) {
    userId = null
    window.location.replace('/')
    return
  }

  if (!session || !next) {
    userId = null
    useAccountStore.setState({ status: 'signed-out', name: '', waitingFor: null })
    return
  }

  const { email, user_metadata: meta } = session.user
  const name: string = email ?? meta.user_name ?? 'Signed in'
  const link = readLink()
  const foreign = link !== null && link.userId !== next
  useAccountStore.setState({ status: 'signed-in', name, dialogOpen: false, notice: null, waitingFor: foreign && hasUnsavedWork(link) ? link.name : null })
  if (useAccountStore.getState().waitingFor !== null) return  // the user decides first, see takeOver()

  if (foreign) clearBrowser()
  userId = next
  if (foreign || !link) writeLink({ userId: next, name, systems: {}, progress: '{}' })
  void sync()
}

// Is there anything here that the linked account does not have yet?
function hasUnsavedWork(link: Link): boolean {
  const { systems } = useSavedStore.getState()
  const draft = readDraft()
  return systems.some(s => link.systems[s.name] !== s.savedAt)
    || JSON.stringify(useProgressStore.getState().progress) !== link.progress
    || (draft !== null && isOwnWork(draft) && !systems.some(s => s.data === draft))
}

// Removes everything that belongs to a person from this browser
function clearBrowser() {
  writeLink(null)
  apply(() => ({}), () => [])
  writeDraft(null)
  markOpened(null)
}

function apply(progress: (now: Progress) => Progress, systems: (now: SavedSystem[]) => SavedSystem[]) {
  applying = true
  useProgressStore.getState().change(progress)
  useSavedStore.getState().change(systems)
  applying = false
}

// ── Sync ───────────────────────────────────────────────────────────────────

function scheduleSync() {
  if (applying || !userId) return
  clearTimeout(timer)
  timer = setTimeout(() => void sync(), SYNC_DELAY_MS)
}

// Runs one sync at a time. A change that arrives in the middle is picked up by a second round.
function sync(): Promise<boolean> {
  clearTimeout(timer)
  if (running) {
    again = true
    return running
  }
  useAccountStore.setState({ sync: 'syncing' })
  running = (async () => {
    let ok: boolean
    do {
      again = false
      ok = await oneTabAtATime(syncOnce).then(() => true, () => false)
    } while (ok && again)
    useAccountStore.setState({ sync: ok ? 'saved' : 'failed' })
    return ok
  })().finally(() => { running = null })
  return running
}

// Tabs share the data and the record of the last sync, so two syncs at once would mislead each other
const oneTabAtATime = (run: () => Promise<void>): Promise<void> =>
  navigator.locks ? navigator.locks.request('sd-playground-sync', run) : run()

interface ProgressRow { drill_id: string; tries: number; hints: number; saw_answer: boolean; solved: boolean; solved_at: string | null }
interface SystemRow { name: string; data: string; saved_at: string }

const toEntry = (r: ProgressRow): DrillProgress => ({
  tries: r.tries, hints: r.hints, sawAnswer: r.saw_answer, solved: r.solved, solvedAt: r.solved_at ? Date.parse(r.solved_at) : null,
})
const toRow = (id: string, p: DrillProgress): ProgressRow => ({
  drill_id: id, tries: p.tries, hints: p.hints, saw_answer: p.sawAnswer, solved: p.solved,
  solved_at: p.solvedAt === null ? null : new Date(p.solvedAt).toISOString(),
})

async function sessionBelongsTo(owner: string) {
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id === owner && userId === owner
}

async function syncOnce() {
  const owner = userId
  if (!owner || !await sessionBelongsTo(owner)) return
  const [progressRows, systemRows] = await Promise.all([
    supabase.from('progress').select('drill_id, tries, hints, saw_answer, solved, solved_at').eq('user_id', owner).throwOnError(),
    supabase.from('systems').select('name, data, saved_at').eq('user_id', owner).throwOnError(),
  ])
  if (!await sessionBelongsTo(owner)) return  // signed out while the answer was on its way
  const link = readLink()
  if (link?.userId !== owner) return

  // From here to the end of apply() nothing waits, so no change made by the user can slip in between
  const remote: Progress = Object.fromEntries((progressRows.data as ProgressRow[]).map(r => [r.drill_id, toEntry(r)]))
  const remoteSystems = (systemRows.data as SystemRow[]).map(r => ({ name: r.name, data: r.data, savedAt: Date.parse(r.saved_at) }))
  let progress: Progress = {}
  let plan = mergeSystems([], [], {})
  apply(
    local => (progress = mergeProgress(local, remote)),
    local => (plan = mergeSystems(local, remoteSystems, link.systems)).systems,
  )

  // The owner is always sent along. If the session has changed hands by now, the database refuses the row.
  await Promise.all(plan.remove.map(name => supabase.from('systems').delete().eq('user_id', owner).eq('name', name).throwOnError()))
  const changed = Object.entries(progress).filter(([id, p]) => DRILL_ID.test(id) && JSON.stringify(p) !== JSON.stringify(remote[id]))
  if (changed.length > 0) {
    await supabase.from('progress').upsert(changed.map(([id, p]) => ({ user_id: owner, ...toRow(id, p) }))).throwOnError()
  }

  // One request each, so that a system the database does not accept cannot hold up the others
  const refused: string[] = []
  await Promise.all(plan.upload.map(async s => {
    const { error } = await supabase.from('systems').upsert({ user_id: owner, name: s.name, data: s.data, saved_at: new Date(s.savedAt).toISOString() })
    if (error && !isRefusal(error.code)) throw error
    if (error) refused.push(s.name)
  }))

  if (readLink()?.userId !== owner) return
  const accepted = plan.systems.filter(s => !refused.includes(s.name))
  writeLink({ ...link, systems: Object.fromEntries(accepted.map(s => [s.name, s.savedAt])), progress: JSON.stringify(progress) })
  useAccountStore.setState({ refused })
}

// Postgres error classes 22 (bad data) and 23 (broken rule): trying the same row again cannot help
const isRefusal = (code: string | undefined) => /^2[23]/.test(code ?? '')

// ── Actions ────────────────────────────────────────────────────────────────

export interface SignInOptions { providers: Provider[]; email: boolean }

// Asks the project which ways of signing in are switched on, so the dialog never offers a dead button
export async function signInOptions(): Promise<SignInOptions> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY! } })
  if (!response.ok) throw new Error(`Settings answered ${response.status}`)
  const { external = {} } = await response.json() as { external?: Record<string, boolean> }
  return { providers: (['github', 'google'] as const).filter(p => external[p]), email: external.email === true }
}

const redirectTo = () => `${window.location.origin}/`

export async function signInWith(provider: Provider) {
  const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo() } })
  if (error) throw error
}

export async function sendSignInLink(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } })
  if (error) throw error
}

export const syncNow = () => sync()

// Returns false when the last changes could not be saved first. Pass force to sign out anyway.
export async function signOut(force = false): Promise<boolean> {
  rescueDraft()  // the canvas is about to be cleared, so it goes into the account as a saved system
  if (!await sync() && !force) return false
  await endSession(clearBrowser)
  return true
}

// Removes the account and everything stored with it. The copy in this browser stays.
export async function deleteAccount() {
  await supabase.rpc('delete_account').throwOnError()
  await endSession(() => writeLink(null))
}

// Another account was used in this browser and left work behind that it never received
export async function takeOver(remove: boolean) {
  if (remove) {
    clearBrowser()
    const { data } = await supabase.auth.getSession()
    enter(data.session)
  } else {
    await supabase.auth.signOut({ scope: 'local' })
  }
}

// Loads the page again at the end, so that nothing of the old session stays in memory
async function endSession(cleanUp: () => void) {
  userId = null
  clearTimeout(timer)
  cleanUp()
  await supabase.auth.signOut({ scope: 'local' })
  window.location.replace('/')
}
