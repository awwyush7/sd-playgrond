import { openSignIn, useAccountStore } from './accountStore'
import { accountsEnabled } from './config'

export function AccountHint() {
  const status = useAccountStore(s => s.status)
  if (!accountsEnabled || status !== 'signed-out') {
    return accountsEnabled ? null : <p className="text-[16px] text-ink-2 mt-4">Your progress is kept in this browser only.</p>
  }
  return (
    <p className="text-[16px] text-ink-2 mt-4">
      Your progress is kept in this browser only. <button onClick={openSignIn} className="text-ink underline underline-offset-4 decoration-line-strong hover:decoration-ink">Sign in</button> to see it on your other devices.
    </p>
  )
}
