import { useState } from 'react'
import { Dialog } from '../components/layout/Dialog'
import { loadSession, useAccountStore } from './accountStore'

const button = 'rounded-md border border-white/20 text-white/85 text-[14px] px-3 py-2 hover:border-white/50 disabled:opacity-50'

const SYNC_TEXT = {
  syncing: 'Saving your latest changes…',
  saved: 'Your progress and saved systems are in your account.',
  failed: 'The last sync did not work. Your work is safe in this browser, and it is tried again with your next change.',
}

export function AccountDialog({ onClose }: { onClose: () => void }) {
  const { name, sync, refused } = useAccountStore()
  const [asking, setAsking] = useState<'sign-out' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch {
      setError('That did not work. Check your connection and try again.')
    }
    setBusy(false)
  }

  const signOut = (force: boolean) => run(async () => {
    if (!await (await loadSession()).signOut(force)) setAsking('sign-out')
  })

  return (
    <Dialog title="Your account" onClose={onClose}>
      <p className="mt-2 text-[15px] text-white break-all">{name}</p>
      <p className="mt-1 text-[14px] leading-relaxed" aria-live="polite">{SYNC_TEXT[sync]}</p>

      {refused.length > 0 && (
        <p className="mt-3 text-[14px] leading-relaxed text-orange-200">
          Only in this browser: {refused.join(', ')}. {refused.length === 1 ? 'It is' : 'They are'} too large for your account, or your account already holds 200 systems.
        </p>
      )}

      {asking === null && (
        <div className="mt-5 flex flex-wrap gap-2">
          {sync === 'failed' && <button disabled={busy} className={button} onClick={() => run(async () => { await (await loadSession()).syncNow() })}>Sync now</button>}
          <button disabled={busy} className={button} onClick={() => signOut(false)}>Sign out</button>
          <button disabled={busy} className={button} onClick={() => setAsking('delete')}>Delete account</button>
        </div>
      )}
      {asking === 'sign-out' && (
        <div className="mt-5">
          <p className="text-[14px] leading-relaxed text-orange-200">Your latest changes could not be saved to your account. If you sign out now, they are lost.</p>
          <div className="mt-3 flex gap-2">
            <button className={button} onClick={() => setAsking(null)}>Stay signed in</button>
            <button disabled={busy} className={button} onClick={() => signOut(true)}>Sign out and lose them</button>
          </div>
        </div>
      )}
      {asking === 'delete' && (
        <div className="mt-5">
          <p className="text-[14px] leading-relaxed text-orange-200">This deletes your account, and the progress and systems stored in it. It cannot be undone. The copy in this browser stays.</p>
          <div className="mt-3 flex gap-2">
            <button className={button} onClick={() => setAsking(null)}>Keep my account</button>
            <button disabled={busy} className={button} onClick={() => run(async () => { await (await loadSession()).deleteAccount() })}>Delete it</button>
          </div>
        </div>
      )}
      {asking === null && <p className="mt-4 text-[13px] leading-relaxed text-white/50">Signing out removes your progress, saved systems and canvas from this browser. They stay in your account, with the canvas as a saved system.</p>}
      {error && <p role="alert" className="mt-4 text-[14px] text-orange-200">{error}</p>}
    </Dialog>
  )
}
