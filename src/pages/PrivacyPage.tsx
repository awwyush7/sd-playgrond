import { accountsEnabled } from '../account/config'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { REPO_URL } from '../data/site'

export function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="max-w-[720px] mx-auto px-5 pt-12 md:pt-16 pb-10 text-[17px] leading-[1.55] text-ink-2">
        <h1 className="display text-[44px] leading-none text-ink">Privacy</h1>

        <h2 className="text-[20px] font-semibold text-ink mt-9">Without an account</h2>
        <p className="mt-2">
          Your progress, your saved systems and your current canvas are stored in this browser. They are not sent anywhere. If you clear the data of this site in your browser settings, they are gone.
        </p>
        <p className="mt-3">A link that you share contains the whole system. Anyone who has the link can open it.</p>

        {accountsEnabled && (
          <>
            <h2 className="text-[20px] font-semibold text-ink mt-9">With an account</h2>
            <p className="mt-2">
              An account is optional. If you sign in, we store your email address, the basic profile that GitHub or Google sends when you sign in with them, your progress and your saved systems. They are kept in a database at Supabase, and are used only to show them to you on your other devices.
            </p>
            <p className="mt-3">Open Account and choose Delete account to remove all of it. This happens at once.</p>
          </>
        )}

        <h2 className="text-[20px] font-semibold text-ink mt-9">Everyone</h2>
        <p className="mt-2">
          There are no ads and no tracking cookies. The site is hosted by Vercel, which handles the technical details of each visit, such as the IP address, to deliver the pages.
        </p>
        <p className="mt-3">
          We count visits with Vercel Web Analytics, which uses no cookies and does not identify you. It receives the name of each page you open, such as a drill, and the first time you solve a drill, that it was solved. It also sees your kind of device and browser, your country and the site that you came from. A shared system is never sent, only that one was opened.
        </p>
        <p className="mt-3">
          Questions? <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4 decoration-line-strong hover:decoration-ink">Open an issue on GitHub</a>.
        </p>
      </main>
      <SiteFooter />
    </>
  )
}
