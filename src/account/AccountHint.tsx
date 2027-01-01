import { openSignIn, useAccountStore } from './accountStore'
import { accountsEnabled } from './config'

export function AccountHint() {
  const status = useAccountStore(s => s.status)
  if (!accountsEnabled || status !== 'signed-out') {
    return accountsEnabled ? null : <p className="text-[14px] text-white/50 mt-3">Your progress is kept in this browser only.</p>
  }
  return (
    <p className="text-[14px] text-white/50 mt-3">
      Your progress is kept in this browser only. <button onClick={openSignIn} className="text-white/85 underline underline-offset-4 decoration-white/30 hover:decoration-white">Sign in</button> to see it on your other devices.
    </p>
  )
}
