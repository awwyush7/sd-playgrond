import { useEffect, useState } from 'react'
import { outline, solid } from '../components/layout/buttons'
import { Dialog } from '../components/layout/Dialog'
import { closeSignIn, loadSession, useAccountStore, type Provider } from './accountStore'
import type { SignInOptions } from './session'

const PROVIDER_NAMES: Record<Provider, string> = { github: 'GitHub', google: 'Google' }

const button = 'w-full h-11 text-[15px]'

export function SignInDialog() {
  const notice = useAccountStore(s => s.notice)
  const [options, setOptions] = useState<SignInOptions | 'loading' | 'unreachable'>('loading')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    loadSession().then(s => s.signInOptions()).then(
      found => { if (current) setOptions(found) },
      () => { if (current) setOptions('unreachable') },
    )
    return () => { current = false }
  }, [])

  async function attempt(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'That did not work. Please try again.')
    }
    setBusy(false)
  }

  const ready = typeof options === 'object'
  const nothingOn = ready && options.providers.length === 0 && !options.email

  return (
    <Dialog title={sentTo ? 'Check your email' : 'Sign in'} onClose={closeSignIn}>
      {sentTo ? (
        <p className="mt-3 text-[15px] leading-relaxed">We sent a link to {sentTo}. Open it to sign in. You can close this page.</p>
      ) : (
        <>
          <p className="mt-2 text-[15px] leading-relaxed">
            You do not need an account. Signing in only keeps your progress and saved systems in sync between your devices.
          </p>
          {notice && <p role="alert" className="mt-4 text-[14px] text-warn-ink">The sign-in did not work: {notice}</p>}
          {options === 'loading' && <p className="mt-5 text-[14px] text-ink-3">Loading…</p>}
          {(options === 'unreachable' || nothingOn) && (
            <p role="alert" className="mt-5 text-[14px] text-warn-ink">Sign-in is not available right now. Everything else works without it, and your progress is kept in this browser.</p>
          )}
          {ready && !nothingOn && (
            <div className="mt-5 space-y-3">
              {options.providers.map(provider => (
                <button
                  key={provider} disabled={busy} className={`${solid} ${button}`}
                  onClick={() => attempt(async () => (await loadSession()).signInWith(provider))}
                >
                  Continue with {PROVIDER_NAMES[provider]}
                </button>
              ))}
              {options.email && (
                <form
                  className="pt-1" onSubmit={e => {
                    e.preventDefault()
                    void attempt(async () => {
                      await (await loadSession()).sendSignInLink(email)
                      setSentTo(email)
                    })
                  }}
                >
                  <label htmlFor="sign-in-email" className="block text-[14px] text-ink-2 mb-1.5">Or get a sign-in link by email</label>
                  <input
                    id="sign-in-email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}
                    className="w-full h-11 rounded-[5px] border border-line-strong bg-page px-3 text-[15px] text-ink"
                  />
                  <button type="submit" disabled={busy} className={`${outline} ${button} mt-2`}>Send the link</button>
                </form>
              )}
            </div>
          )}
          {error && <p role="alert" className="mt-4 text-[14px] text-warn-ink">{error}</p>}
        </>
      )}
    </Dialog>
  )
}
