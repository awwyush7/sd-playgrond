import { useEffect, useState } from 'react'
import { Dialog } from '../components/layout/Dialog'
import { closeSignIn, loadSession, useAccountStore, type Provider } from './accountStore'
import type { SignInOptions } from './session'

const PROVIDER_NAMES: Record<Provider, string> = { github: 'GitHub', google: 'Google' }

const button = 'w-full rounded-md text-[15px] font-medium px-4 py-2.5 disabled:opacity-50'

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
          {notice && <p role="alert" className="mt-4 text-[14px] text-orange-200">The sign-in did not work: {notice}</p>}
          {options === 'loading' && <p className="mt-5 text-[14px] text-white/55">Loading…</p>}
          {(options === 'unreachable' || nothingOn) && (
            <p role="alert" className="mt-5 text-[14px] text-orange-200">Sign-in is not available right now. Everything else works without it, and your progress is kept in this browser.</p>
          )}
          {ready && !nothingOn && (
            <div className="mt-5 space-y-3">
              {options.providers.map(provider => (
                <button
                  key={provider} disabled={busy} className={`${button} bg-white text-black hover:bg-white/85`}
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
                  <label htmlFor="sign-in-email" className="block text-[14px] text-white/65 mb-1.5">Or get a sign-in link by email</label>
                  <input
                    id="sign-in-email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}
                    className="w-full rounded-md border border-white/20 bg-[#0e0f12] px-3 py-2.5 text-[15px] text-white"
                  />
                  <button type="submit" disabled={busy} className={`${button} mt-2 border border-white/25 text-white hover:border-white/60`}>Send the link</button>
                </form>
              )}
            </div>
          )}
          {error && <p role="alert" className="mt-4 text-[14px] text-orange-200">{error}</p>}
        </>
      )}
    </Dialog>
  )
}
