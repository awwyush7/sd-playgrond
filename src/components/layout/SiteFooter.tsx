import { REPO_URL } from '../../data/site'
import { RouteLink } from './RouteLink'

export function SiteFooter() {
  const link = 'text-white/75 underline underline-offset-4 decoration-white/25 hover:text-white hover:decoration-white'
  return (
    <footer className="border-t border-white/10 mt-20 py-8 text-[14px] text-white/55 flex flex-wrap gap-x-6 gap-y-2">
      <p className="mr-auto">Free to use. You do not need an account.</p>
      <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className={link}>Report a problem</a>
      <a href={REPO_URL} target="_blank" rel="noreferrer" className={link}>Source code</a>
      <RouteLink to={{ page: 'privacy' }} className={link}>Privacy</RouteLink>
    </footer>
  )
}
