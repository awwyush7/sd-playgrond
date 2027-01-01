import { accountsEnabled } from '../account/config'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { REPO_URL } from '../data/site'

export function PrivacyPage() {
  return (
    <>
      <SiteHeader className="sticky top-0 z-20" />
      <main className="max-w-[680px] mx-auto px-5 pt-12 md:pt-16 text-[16px] leading-relaxed text-white/75">
        <h1 className="text-[32px] font-semibold text-white tracking-[-0.02em]">Privacy</h1>

        <h2 className="text-[18px] font-medium text-white mt-8">Without an account</h2>
        <p className="mt-2">
          Your progress, your saved systems and your current canvas are stored in this browser. They are not sent anywhere. If you clear the data of this site in your browser settings, they are gone.
        </p>
        <p className="mt-3">A link that you share contains the whole system. Anyone who has the link can open it.</p>

        {accountsEnabled && (
          <>
            <h2 className="text-[18px] font-medium text-white mt-8">With an account</h2>
            <p className="mt-2">
              An account is optional. If you sign in, we store your email address, the basic profile that GitHub or Google sends when you sign in with them, your progress and your saved systems. They are kept in a database at Supabase, and are used only to show them to you on your other devices.
            </p>
            <p className="mt-3">Open Account and choose Delete account to remove all of it. This happens at once.</p>
          </>
        )}

        <h2 className="text-[18px] font-medium text-white mt-8">Everyone</h2>
        <p className="mt-2">
          There are no ads and no tracking cookies. The site is hosted by Vercel, which handles the technical details of each visit, such as the IP address, to deliver the pages.
        </p>
        <p className="mt-3">
          Questions? <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-white">Open an issue on GitHub</a>.
        </p>
        <SiteFooter />
      </main>
    </>
  )
}
