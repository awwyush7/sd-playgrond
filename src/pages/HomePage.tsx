import { DRILLS } from '../drills'
import { STRIPS } from '../drills/strips'
import type { Drill } from '../drills/types'
import { describeSolve, NOT_STARTED } from '../drills/progress'
import { useProgressStore } from '../stores/progressStore'
import { TEMPLATES } from '../data/templateList'
import { LiveSystem } from '../components/home/LiveSystem'
import { outline, solid } from '../components/layout/buttons'
import { RouteLink } from '../components/layout/RouteLink'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { OutageStrip } from '../components/system/OutageStrip'
import { Schematic } from '../components/system/Schematic'

const column = 'max-w-[1200px] mx-auto px-5'

export function HomePage() {
  const progress = useProgressStore(s => s.progress)
  const solved = DRILLS.filter(d => progress[d.id]?.solved).length
  const next = DRILLS.find(d => !progress[d.id]?.solved)

  return (
    <>
      <SiteHeader />
      <main>
        <div className="bg-panel">
          <section className={`${column} pt-10 sm:pt-16 pb-10 sm:pb-14`}>
            <div className="grid lg:grid-cols-[1fr_360px] gap-x-12 gap-y-7 items-end">
              <h1 className="display text-[44px] sm:text-[64px] lg:text-[78px] leading-[0.98] max-w-[740px]">
                This system is failing. Find out why and fix it.
              </h1>
              <div>
                <p className="text-[17px] sm:text-[18px] leading-[1.5] text-ink-2">
                  Each drill is a running simulation with real queues, timeouts and retries. Change the settings, and it decides if your fix works. If it does not, you find out why.
                </p>
                <RouteLink to={next ? { page: 'drill', id: next.id } : { page: 'progress' }} className={`${solid} inline-block mt-5 px-6 py-3.5 text-[17px]`}>
                  {!next ? 'Review what you solved' : solved === 0 ? 'Start the first drill' : 'Start the next drill'}
                </RouteLink>
              </div>
            </div>
            <div className="mt-12 sm:mt-16"><LiveSystem /></div>
          </section>
        </div>

        <section className={`${column} pt-16 sm:pt-24`} aria-labelledby="drills">
          <div className="grid lg:grid-cols-[1fr_480px] gap-x-12 gap-y-4 items-end pb-7">
            <h2 id="drills" className="display text-[34px] sm:text-[44px] leading-none">
              {solved === 0 ? `${DRILLS.length} drills` : `${solved} of ${DRILLS.length} drills solved`}
            </h2>
            <p className="text-[16px] leading-[1.5] text-ink-2">
              Every strip is one minute of a real replay. Taller bars are longer waits, and red seconds miss the goal. Solve a drill, and its strip shows that minute with the fix.
            </p>
          </div>
          <ul>{DRILLS.map(drill => <DrillRow key={drill.id} drill={drill} />)}</ul>
        </section>

        <section className="bg-panel mt-20 sm:mt-28 py-16 sm:py-24" aria-labelledby="build">
          <div className={`${column} grid lg:grid-cols-[1fr_600px] gap-x-12 gap-y-10`}>
            <div>
              <h2 id="build" className="display text-[34px] sm:text-[44px] leading-[1.02]">Build your own system</h2>
              <p className="text-[17px] leading-[1.5] text-ink-2 mt-5 max-w-[42ch]">
                Connect clients, services, caches and databases. Run traffic through them, and see which part gives up first. Every system has a link that you can share.
              </p>
              <RouteLink to={{ page: 'build' }} className={`${outline} inline-block mt-7 px-5 py-3 text-[16px]`}>Open the builder</RouteLink>
            </div>
            <ul>
              {TEMPLATES.map(t => (
                <li key={t.id}>
                  <RouteLink to={{ page: 'build', template: t.id }} className="group grid sm:grid-cols-[1fr_190px] items-center gap-x-8 gap-y-2 py-4 -mx-4 px-4 rounded-[5px] hover:bg-hover">
                    <span>
                      <span className="block text-[18px] font-semibold group-hover:underline underline-offset-4">{t.name}</span>
                      <span className="block text-[15px] text-ink-2 mt-0.5">{t.description}</span>
                    </span>
                    <Schematic id={t.id} className="h-12 w-full max-sm:order-first" />
                  </RouteLink>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}

function DrillRow({ drill }: { drill: Drill }) {
  const progress = useProgressStore(s => s.progress[drill.id]) ?? NOT_STARTED
  const strips = STRIPS[drill.id]
  return (
    <li className="border-t border-line last:border-b">
      <RouteLink to={{ page: 'drill', id: drill.id }} className="group grid md:grid-cols-[1fr_300px_200px] gap-x-10 gap-y-3 items-center py-5 sm:py-6 -mx-4 px-4 rounded-[5px] hover:bg-hover">
        <span>
          <span className="block text-[20px] sm:text-[22px] leading-tight font-semibold tracking-[-0.01em] group-hover:underline underline-offset-4">{drill.title}</span>
          <span className="block text-[16px] leading-snug text-ink-2 mt-1.5">{drill.summary}</span>
        </span>
        <OutageStrip strip={progress.solved ? strips.fixed : strips.broken} className="w-full h-11" />
        <span className="text-[15px] leading-snug md:text-right text-ink-2">
          {progress.solved ? (
            <>
              <span className="text-ok-ink font-semibold">✓ {drill.concept}</span>
              <span className="max-md:before:content-[',_'] md:block">{describeSolve(progress) || 'Solved'}</span>
            </>
          ) : (
            <>
              <span className="text-ink font-medium">{drill.level}</span>
              <span className="max-md:before:content-[',_'] md:block">
                {progress.tries > 0 ? `${progress.tries} ${progress.tries === 1 ? 'try' : 'tries'} so far` : `${drill.minutes} min`}
              </span>
            </>
          )}
        </span>
      </RouteLink>
    </li>
  )
}
