import { DRILLS } from '../drills'
import { STRIPS } from '../drills/strips'
import type { Drill } from '../drills/types'
import { describeSolve, type DrillProgress } from '../drills/progress'
import { useProgressStore } from '../stores/progressStore'
import { AccountHint } from '../account/AccountHint'
import { ShareResult } from '../components/drill/ShareResult'
import { outline, solid } from '../components/layout/buttons'
import { RouteLink } from '../components/layout/RouteLink'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { OutageStrip } from '../components/system/OutageStrip'

const column = 'max-w-[1200px] mx-auto px-5'

export function ProgressPage() {
  const progress = useProgressStore(s => s.progress)
  const solved = DRILLS.filter(d => progress[d.id]?.solved)
  const next = DRILLS.find(d => !progress[d.id]?.solved)

  return (
    <>
      <SiteHeader />
      <main>
        <div className="bg-panel">
          <section className={`${column} pt-10 sm:pt-14 pb-12 sm:pb-16`}>
            <h1 className="display text-[44px] sm:text-[64px] leading-none">{solved.length} of {DRILLS.length} solved</h1>
            <AccountHint />
            <ul className="grid grid-cols-2 lg:grid-cols-3 gap-x-6 sm:gap-x-8 gap-y-8 mt-10 sm:mt-12">
              {DRILLS.map(drill => {
                const done = progress[drill.id]?.solved ?? false
                return (
                  <li key={drill.id}>
                    <RouteLink to={{ page: 'drill', id: drill.id }} className="group block">
                      <OutageStrip strip={done ? STRIPS[drill.id].fixed : STRIPS[drill.id].broken} className="w-full h-12" />
                      <span className="block text-[15px] sm:text-[16px] leading-snug font-semibold mt-2.5 group-hover:underline underline-offset-4">{drill.title}</span>
                      <span className={`block text-[14px] mt-0.5 ${done ? 'text-ok-ink' : 'text-ink-2'}`}>{done ? `✓ ${drill.concept}` : `${drill.level}, ${drill.minutes} min`}</span>
                    </RouteLink>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        <div className={`${column} pt-14 sm:pt-20`}>
          <div className="grid lg:grid-cols-[360px_1fr] gap-x-16 gap-y-8">
            <div>
              <h2 className="display text-[30px] sm:text-[34px] leading-tight">What you learned</h2>
              <p className="text-[17px] leading-[1.5] text-ink-2 mt-3">
                {solved.length === 0
                  ? 'When you solve a drill, a short note about what went wrong is kept here, so you can read it again later.'
                  : 'Come back in a few weeks. Say the cause in your own words first, and then open the note.'}
              </p>
              {next && (
                <RouteLink to={{ page: 'drill', id: next.id }} className={`${solid} inline-block mt-6 px-5 py-3 text-[16px]`}>
                  {solved.length === 0 ? 'Start the first drill' : 'Start the next drill'}
                </RouteLink>
              )}
            </div>
            {solved.length > 0 && (
              <ul className="border-t border-line">
                {solved.map(drill => <Note key={drill.id} drill={drill} progress={progress[drill.id]} />)}
              </ul>
            )}
          </div>
        </div>
      </main>
      <div className="mt-16 sm:mt-24"><SiteFooter /></div>
    </>
  )
}

function Note({ drill, progress }: { drill: Drill; progress: DrillProgress }) {
  const date = progress.solvedAt && new Date(progress.solvedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <li className="border-b border-line">
      <details className="group">
        <summary className="flex items-baseline justify-between gap-6 py-5 list-none [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-[20px] leading-tight font-semibold group-hover:underline underline-offset-4">{drill.title}</span>
            <span className="block text-[15px] text-ink-2 mt-1">
              {[describeSolve(progress) && `Solved ${describeSolve(progress)}`, date].filter(Boolean).join('. ') || 'Solved'}
            </span>
          </span>
          <span className="text-[15px] text-ink-2 whitespace-nowrap">
            <span className="group-open:hidden">Read</span><span className="hidden group-open:inline">Close</span>
          </span>
        </summary>
        <div className="pb-7 space-y-4 text-[17px] leading-[1.55] text-ink-2 max-w-[68ch]">
          <h3 className="text-ink font-semibold">{drill.concept}</h3>
          <p>{drill.debrief.cause}</p>
          <p>{drill.debrief.fix}</p>
          <p>Read more: <a href={drill.debrief.reading.url} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4 decoration-line-strong hover:decoration-ink">{drill.debrief.reading.title}</a></p>
          <div className="flex flex-wrap gap-2">
            <RouteLink to={{ page: 'drill', id: drill.id }} className={`${outline} text-[15px] px-4 py-2.5`}>Solve it again</RouteLink>
            <ShareResult drill={drill} progress={progress} />
          </div>
        </div>
      </details>
    </li>
  )
}
