import { useState } from 'react'
import { AccountDialog } from './AccountDialog'
import { openSignIn, useAccountStore } from './accountStore'
import { accountsEnabled } from './config'
import { SignInDialog } from './SignInDialog'

export function AccountButton() {
  const { status, sync, dialogOpen } = useAccountStore()
  const [accountOpen, setAccountOpen] = useState(false)
  if (!accountsEnabled || status === 'starting') return null

  const style = 'text-[14px] text-white/75 hover:text-white whitespace-nowrap'
  return (
    <>
      {status === 'signed-in'
        ? <button onClick={() => setAccountOpen(true)} className={style}>Account{sync === 'failed' && <span className="text-orange-300"> (not synced)</span>}</button>
        : <button onClick={openSignIn} className={style}>Sign in</button>}
      {status === 'signed-out' && dialogOpen && <SignInDialog />}
      {status === 'signed-in' && accountOpen && <AccountDialog onClose={() => setAccountOpen(false)} />}
    </>
  )
}
