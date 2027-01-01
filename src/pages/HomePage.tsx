import { DRILLS } from '../drills'
import type { Drill } from '../drills/types'
import { describeSolve, NOT_STARTED } from '../drills/progress'
import { useProgressStore } from '../stores/progressStore'
import { TEMPLATES } from '../data/templateList'
import { LiveIncident } from '../components/home/LiveIncident'
import { RouteLink } from '../components/layout/RouteLink'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'

export function HomePage() {
  const progress = useProgressStore(s => s.progress)
  const solved = DRILLS.filter(d => progress[d.id]?.solved).length
  const next = DRILLS.find(d => !progress[d.id]?.solved)

  return (
    <>
      <SiteHeader className="sticky top-0 z-20" />
      <main className="max-w-[1120px] mx-auto px-5">
        <section className="grid lg:grid-cols-[5fr_6fr] gap-10 lg:gap-14 items-center pt-12 md:pt-20">
          <div>
            <h1 className="text-[34px] md:text-[46px] font-semibold text-white leading-[1.08] tracking-[-0.025em] text-balance">
              This system is failing. Find out why and fix it.
            </h1>
            <p className="text-[17px] leading-relaxed text-white/70 mt-5 max-w-[46ch]">
              Each drill is a running simulation with real queues, timeouts and retries. Change the settings, and the simulation decides if your fix works.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              {next
                ? <RouteLink to={{ page: 'drill', id: next.id }} className="rounded-md bg-white text-black text-[15px] font-medium px-5 py-3 hover:bg-white/85">
                    {solved === 0 ? 'Start the first drill' : 'Start the next drill'}
                  </RouteLink>
                : <RouteLink to={{ page: 'progress' }} className="rounded-md bg-white text-black text-[15px] font-medium px-5 py-3 hover:bg-white/85">
                    Review what you solved
                  </RouteLink>}
              <span className="text-[14px] text-white/55">{next ? `${next.title}, ${next.minutes} min` : 'You solved every drill.'}</span>
            </div>
          </div>
          <LiveIncident />
        </section>

        <section className="mt-20 md:mt-28" aria-labelledby="drills">
          <div className="grid lg:grid-cols-[5fr_6fr] gap-x-14 gap-y-3 items-end mb-6">
            <h2 id="drills" className="text-[24px] font-semibold text-white tracking-[-0.01em]">
              {DRILLS.length} drills{solved > 0 && <span className="text-white/50 font-normal">, {solved} solved</span>}
            </h2>
            <p className="text-[15px] leading-relaxed text-white/60">
              Read the alert, watch the system and change its settings. Your fix is then tested against the whole incident three times, with different traffic each time.
            </p>
          </div>
          <ul className="border-t border-white/10">
            {DRILLS.map(drill => <DrillRow key={drill.id} drill={drill} />)}
          </ul>
        </section>

        <section className="mt-20" aria-labelledby="build">
          <div className="grid lg:grid-cols-[5fr_6fr] gap-x-14 gap-y-8">
            <div>
              <h2 id="build" className="text-[24px] font-semibold text-white tracking-[-0.01em]">Build your own system</h2>
              <p className="text-[15px] leading-relaxed text-white/60 mt-3 max-w-[46ch]">
                Connect clients, services, caches and databases on a canvas. Run traffic through them and see which part gives up first. Every system has a link that you can share.
              </p>
              <RouteLink to={{ page: 'build' }} className="inline-block mt-5 rounded-md border border-white/25 text-white text-[14px] font-medium px-4 py-2.5 hover:border-white/60">
                Open the builder
              </RouteLink>
            </div>
            <div>
              <p className="text-[14px] text-white/55 pb-3 border-b border-white/10">Or start from an example</p>
              <ul>
                {TEMPLATES.map(t => (
                  <li key={t.id} className="border-b border-white/10">
                    <RouteLink to={{ page: 'build', template: t.id }} className="group block py-3">
                      <span className="text-[15px] text-white group-hover:underline underline-offset-4">{t.name}</span>
                      <span className="block text-[14px] text-white/55">{t.description}</span>
                    </RouteLink>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <SiteFooter />
      </main>
    </>
  )
}

function DrillRow({ drill }: { drill: Drill }) {
  const progress = useProgressStore(s => s.progress[drill.id]) ?? NOT_STARTED
  return (
    <li className="border-b border-white/10">
      <RouteLink to={{ page: 'drill', id: drill.id }} className="group grid sm:grid-cols-[1fr_auto] gap-x-8 gap-y-1 py-4 -mx-3 px-3 hover:bg-white/[0.03]">
        <span>
          <span className="text-[17px] font-medium text-white group-hover:underline underline-offset-4">{drill.title}</span>
          <span className="block text-[15px] text-white/60 mt-0.5">{drill.summary}</span>
        </span>
        <span className="text-[14px] text-white/55 sm:text-right">
          {progress.solved ? (
            <>
              <span className="text-white/85">✓ {drill.concept}</span>
              <span className="max-sm:before:content-[',_'] sm:block sm:mt-0.5">{describeSolve(progress) || 'Solved'}</span>
            </>
          ) : (
            <>
              <span>{drill.level}</span>
              <span className="max-sm:before:content-[',_'] sm:block sm:mt-0.5">
                {progress.tries > 0 ? `${progress.tries} ${progress.tries === 1 ? 'try' : 'tries'} so far` : `${drill.minutes} min`}
              </span>
            </>
          )}
        </span>
      </RouteLink>
    </li>
  )
}
