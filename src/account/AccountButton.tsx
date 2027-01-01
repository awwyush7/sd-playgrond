import { useState } from 'react'
import { AccountDialog } from './AccountDialog'
import { TakeOverDialog } from './TakeOverDialog'
import { openSignIn, useAccountStore } from './accountStore'
import { accountsEnabled } from './config'
import { SignInDialog } from './SignInDialog'

export function AccountButton() {
  const { status, sync, dialogOpen, waitingFor } = useAccountStore()
  const [accountOpen, setAccountOpen] = useState(false)
  if (!accountsEnabled || status === 'starting') return null

  const style = 'h-9 px-1 sm:px-2 text-[15px] text-ink-2 hover:text-ink whitespace-nowrap'
  return (
    <>
      {status === 'signed-in'
        ? <button onClick={() => setAccountOpen(true)} className={style}>Account{sync === 'failed' && <span className="text-warn-ink" title="Not synced"><span className="max-sm:sr-only"> (not synced)</span><span aria-hidden="true" className="sm:hidden font-bold"> !</span></span>}</button>
        : <button onClick={openSignIn} className={style}>Sign in</button>}
      {status === 'signed-out' && dialogOpen && <SignInDialog />}
      {status === 'signed-in' && waitingFor !== null && <TakeOverDialog other={waitingFor} />}
      {status === 'signed-in' && waitingFor === null && accountOpen && <AccountDialog onClose={() => setAccountOpen(false)} />}
    </>
  )
}
