import { create } from 'zustand'
import { accountsEnabled } from './config'

export type Provider = 'github' | 'google'

interface AccountState {
  status: 'starting' | 'signed-out' | 'signed-in'
  name: string                                // e-mail address, or the name from GitHub or Google
  sync: 'syncing' | 'saved' | 'failed'
  refused: string[]                           // saved systems that the database did not accept
  waitingFor: string | null                   // another account that left unsaved work in this browser
  dialogOpen: boolean
  notice: string | null                       // why a sign-in link did not work
}

export const useAccountStore = create<AccountState>()(() => ({
  status: 'starting', name: '', sync: 'saved', refused: [], waitingFor: null, dialogOpen: false, notice: null,
}))

export const openSignIn = () => useAccountStore.setState({ dialogOpen: true })
export const closeSignIn = () => useAccountStore.setState({ dialogOpen: false, notice: null })

// The Supabase library is large, so it is fetched on its own, and only on sites that use it
export const loadSession = () => import('./session')

export function startAccounts() {
  if (!accountsEnabled) return
  loadSession().then(session => session.start()).catch(() => useAccountStore.setState({ status: 'signed-out' }))
}
