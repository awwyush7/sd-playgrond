import { REPO_URL } from '../../data/site'
import { RouteLink } from './RouteLink'

export function SiteFooter() {
  const link = 'text-ink-2 underline underline-offset-4 decoration-line-strong hover:text-ink hover:decoration-ink'
  return (
    <footer className="max-w-[1200px] mx-auto px-5 py-10 text-[15px] text-ink-2 flex flex-wrap gap-x-7 gap-y-2">
      <p className="mr-auto">Free to use. You do not need an account.</p>
      <RouteLink to={{ page: 'how' }} className={link}>How it works</RouteLink>
      <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className={link}>Report a problem</a>
      <a href={REPO_URL} target="_blank" rel="noreferrer" className={link}>Source code</a>
      <RouteLink to={{ page: 'privacy' }} className={link}>Privacy</RouteLink>
    </footer>
  )
}
