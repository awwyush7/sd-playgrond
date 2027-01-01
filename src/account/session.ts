import { createClient, type Session } from '@supabase/supabase-js'
import { mergeProgress, type DrillProgress, type Progress } from '../drills/progress'
import { useProgressStore } from '../stores/progressStore'
import { useSavedStore } from '../stores/savedStore'
import { readStorage, writeStorage } from '../utils/storage'
import { useAccountStore, type Provider } from './accountStore'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import { mergeSystems, type Deletion } from './mergeSystems'

/*
 * The browser always works on its own copy. Signing in adds a sync: read the account, merge, write
 * back what the account does not have yet. A failed sync loses nothing and is tried again later.
 */

const LINK_KEY = 'sd-playground-account'
const SYNC_DELAY_MS = 1500

const supabase = createClient(SUPABASE_URL!, SUPABASE_KEY!)

// Which account the data in this browser belongs to
interface Link { userId: string; syncedAt: number; deletions: Deletion[] }

function readLink(): Link | null {
  try {
    const link = JSON.parse(readStorage(LINK_KEY) ?? 'null') as Link | null
    return link && typeof link.userId === 'string' && Array.isArray(link.deletions) ? link : null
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
  useSavedStore.subscribe((now, before) => {
    if (applying || !userId) return
    const link = readLink()
    const gone = before.systems.filter(s => !now.systems.some(n => n.name === s.name))
    if (link && gone.length > 0) {
      writeLink({ ...link, deletions: [...link.deletions, ...gone.map(s => ({ name: s.name, at: Date.now() }))] })
    }
    scheduleSync()
  })
  window.addEventListener('online', scheduleSync)
}

function enter(session: Session | null) {
  const next = session?.user.id ?? null
  if (!session || !next) {
    userId = null
    useAccountStore.setState({ status: 'signed-out', name: '' })
    return
  }
  if (next === userId) return  // only the token was refreshed
  userId = next
  const { email, user_metadata: meta } = session.user
  useAccountStore.setState({ status: 'signed-in', name: email ?? meta.user_name ?? 'Signed in', dialogOpen: false, notice: null })

  const link = readLink()
  if (link?.userId !== next) {
    if (link) clearLocal()  // it belongs to the account that was used here before
    writeLink({ userId: next, syncedAt: 0, deletions: [] })
  }
  void sync()
}

function clearLocal() {
  apply({}, [])
}

function apply(progress: Progress, systems: Parameters<ReturnType<typeof useSavedStore.getState>['setAll']>[0]) {
  applying = true
  useProgressStore.getState().setAll(progress)
  useSavedStore.getState().setAll(systems)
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
      ok = await syncOnce().then(() => true, () => false)
    } while (ok && again)
    useAccountStore.setState({ sync: ok ? 'saved' : 'failed' })
    return ok
  })().finally(() => { running = null })
  return running
}

interface ProgressRow { drill_id: string; tries: number; hints: number; saw_answer: boolean; solved: boolean; solved_at: string | null }
interface SystemRow { name: string; data: string; saved_at: string }

const toEntry = (r: ProgressRow): DrillProgress => ({
  tries: r.tries, hints: r.hints, sawAnswer: r.saw_answer, solved: r.solved, solvedAt: r.solved_at ? Date.parse(r.solved_at) : null,
})
const toRow = (id: string, p: DrillProgress): ProgressRow => ({
  drill_id: id, tries: p.tries, hints: p.hints, saw_answer: p.sawAnswer, solved: p.solved,
  solved_at: p.solvedAt === null ? null : new Date(p.solvedAt).toISOString(),
})

async function syncOnce() {
  const owner = userId
  if (!owner) return
  const [progressRows, systemRows] = await Promise.all([
    supabase.from('progress').select('drill_id, tries, hints, saw_answer, solved, solved_at').throwOnError(),
    supabase.from('systems').select('name, data, saved_at').throwOnError(),
  ])
  const link = readLink()
  if (userId !== owner || link?.userId !== owner) return  // signed out while the answer was on its way

  // From here to apply() nothing waits, so no change made by the user can slip in between
  const syncedAt = Date.now()
  const remote: Progress = Object.fromEntries((progressRows.data as ProgressRow[]).map(r => [r.drill_id, toEntry(r)]))
  const progress = mergeProgress(useProgressStore.getState().progress, remote)
  const plan = mergeSystems({
    local: useSavedStore.getState().systems,
    remote: (systemRows.data as SystemRow[]).map(r => ({ name: r.name, data: r.data, savedAt: Date.parse(r.saved_at) })),
    syncedAt: link.syncedAt,
    deletions: link.deletions,
  })
  apply(progress, plan.systems)

  const changed = Object.entries(progress).filter(([id, p]) => JSON.stringify(p) !== JSON.stringify(remote[id]))
  if (changed.length > 0) {
    await supabase.from('progress').upsert(changed.map(([id, p]) => toRow(id, p))).throwOnError()
  }
  if (plan.upload.length > 0) {
    await supabase.from('systems').upsert(plan.upload.map(s => ({ name: s.name, data: s.data, saved_at: new Date(s.savedAt).toISOString() }))).throwOnError()
  }
  // One by one, because a list would need its own escaping for names with quotes or commas
  await Promise.all(plan.remove.map(name => supabase.from('systems').delete().eq('name', name).throwOnError()))

  const latest = readLink()
  if (latest?.userId === owner) {
    writeLink({ userId: owner, syncedAt, deletions: latest.deletions.filter(d => d.at > syncedAt) })
  }
}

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
  if (!force && !await sync()) return false
  userId = null
  writeLink(null)
  clearLocal()
  await supabase.auth.signOut({ scope: 'local' })
  return true
}

// Removes the account and everything stored with it. The copy in this browser stays.
export async function deleteAccount() {
  await supabase.rpc('delete_account').throwOnError()
  userId = null
  writeLink(null)
  await supabase.auth.signOut({ scope: 'local' })
}
