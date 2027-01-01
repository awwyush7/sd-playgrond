import { DRILLS } from '../drills'
import type { Drill } from '../drills/types'
import { describeSolve, type DrillProgress } from '../drills/progress'
import { useProgressStore } from '../stores/progressStore'
import { AccountHint } from '../account/AccountHint'
import { ShareResult } from '../components/drill/ShareResult'
import { RouteLink } from '../components/layout/RouteLink'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'

export function ProgressPage() {
  const progress = useProgressStore(s => s.progress)
  const solved = DRILLS.filter(d => progress[d.id]?.solved)
  const open = DRILLS.filter(d => !progress[d.id]?.solved)

  return (
    <>
      <SiteHeader className="sticky top-0 z-20" />
      <main className="max-w-[760px] mx-auto px-5 pt-12 md:pt-16">
        <h1 className="text-[32px] font-semibold text-white tracking-[-0.02em]">
          {solved.length === 0 ? 'Nothing solved yet' : `${solved.length} of ${DRILLS.length} drills solved`}
        </h1>
        <p className="text-[16px] leading-relaxed text-white/65 mt-3">
          {solved.length === 0
            ? 'When you solve a drill, a short note about what went wrong is kept here, so you can read it again later.'
            : 'Read these again in a few weeks. Try to say the cause in your own words before you open a note.'}
        </p>
        <AccountHint />

        {solved.length > 0 && (
          <ul className="mt-9 border-t border-white/10">
            {solved.map(drill => <Note key={drill.id} drill={drill} progress={progress[drill.id]} />)}
          </ul>
        )}

        {open.length > 0 && (
          <section className="mt-12">
            <h2 className="text-[17px] font-medium text-white">{solved.length === 0 ? 'Drills' : 'Still to solve'}</h2>
            <ul className="mt-3 border-t border-white/10">
              {open.map(drill => (
                <li key={drill.id} className="border-b border-white/10">
                  <RouteLink to={{ page: 'drill', id: drill.id }} className="group flex items-baseline justify-between gap-6 py-3">
                    <span className="text-[15px] text-white/85 group-hover:underline underline-offset-4">{drill.title}</span>
                    <span className="text-[14px] text-white/50 whitespace-nowrap">{drill.level}, {drill.minutes} min</span>
                  </RouteLink>
                </li>
              ))}
            </ul>
          </section>
        )}
        <SiteFooter />
      </main>
    </>
  )
}

function Note({ drill, progress }: { drill: Drill; progress: DrillProgress }) {
  const date = progress.solvedAt && new Date(progress.solvedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <li className="border-b border-white/10">
      <details className="group">
        <summary className="flex items-baseline justify-between gap-6 py-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span>
            <span className="text-[17px] font-medium text-white group-hover:underline underline-offset-4">{drill.title}</span>
            <span className="block text-[14px] text-white/55 mt-0.5">
              {[describeSolve(progress) && `Solved ${describeSolve(progress)}`, date].filter(Boolean).join('. ') || 'Solved'}
            </span>
          </span>
          <span className="text-[14px] text-white/60 whitespace-nowrap">
            <span className="group-open:hidden">Read</span><span className="hidden group-open:inline">Close</span>
          </span>
        </summary>
        <div className="pb-6 space-y-4 text-[15px] leading-relaxed text-white/75">
          <h3 className="text-white font-medium">{drill.concept}</h3>
          <p>{drill.debrief.cause}</p>
          <p>{drill.debrief.fix}</p>
          <p>Read more: <a href={drill.debrief.reading.url} target="_blank" rel="noreferrer" className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-white">{drill.debrief.reading.title}</a></p>
          <div className="flex flex-wrap gap-2">
            <RouteLink to={{ page: 'drill', id: drill.id }} className="rounded-md border border-white/20 text-white/85 text-[14px] px-3 py-2 hover:border-white/50">Solve it again</RouteLink>
            <ShareResult drill={drill} progress={progress} />
          </div>
        </div>
      </details>
    </li>
  )
}
