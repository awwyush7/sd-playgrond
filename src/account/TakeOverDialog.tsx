import { useState } from 'react'
import { Dialog } from '../components/layout/Dialog'
import { loadSession } from './accountStore'

const button = 'rounded-md border border-white/20 text-white/85 text-[14px] px-3 py-2 hover:border-white/50 disabled:opacity-50'

// Two people, or one person with two accounts. Only the user can tell, so nothing is mixed or removed unasked.
export function TakeOverDialog({ other }: { other: string }) {
  const [busy, setBusy] = useState(false)
  const choose = (remove: boolean) => {
    setBusy(true)
    void loadSession().then(s => s.takeOver(remove)).finally(() => setBusy(false))
  }
  return (
    <Dialog title="This browser was used with another account" onClose={() => choose(false)}>
      <p className="mt-3 text-[15px] leading-relaxed">
        It still holds work of <span className="text-white break-all">{other}</span> that was never stored in that account. To keep it, sign out here and sign in with that account first.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button disabled={busy} className={button} onClick={() => choose(false)}>Sign out and keep it</button>
        <button disabled={busy} className={button} onClick={() => choose(true)}>Remove it and continue</button>
      </div>
    </Dialog>
  )
}
