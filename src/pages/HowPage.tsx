import type { ReactNode } from 'react'
import { OutageStrip } from '../components/system/OutageStrip'
import { RouteLink } from '../components/layout/RouteLink'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { REPO_URL } from '../data/site'
import { DRILLS, findDrill } from '../drills'
import { STRIPS } from '../drills/strips'

const column = 'max-w-[1200px] mx-auto px-5'
const link = 'text-ink underline underline-offset-4 decoration-line-strong hover:decoration-ink'

const EXAMPLE = findDrill('still-down')!
const WRONG_TURNS = DRILLS.reduce((sum, d) => sum + d.debrief.traps.length + d.wrongTurns.length, 0)

// What the simulation does. Keep this in step with src/simulation/engine.ts
const RULES = [
  ['Traffic', 'Requests arrive at random moments, so they come in bunches. That is why a system needs more capacity than its average load.'],
  ['Workers', 'A service handles a fixed number of requests at once. A request keeps its worker until it is finished, also while it waits for another service.'],
  ['Connections', 'A database runs a fixed number of queries at once, and the rest wait in line. Past its limit, more connections only make each query slower.'],
  ['Timeouts', 'When a caller gives up, the work that it asked for still runs. That wasted work is what keeps many outages going.'],
  ['Retries', 'Each retry waits longer than the one before, with some randomness. A retry budget limits them to a share of all requests.'],
  ['Circuit breakers', 'A service can have one for each service that it calls. After too many failures it stops calling, and only lets a single trial call through from time to time.'],
  ['Caches', 'A cache has a fixed hit rate, or it keeps real entries that expire.'],
  ['Network', 'A link can have a delay. It is paid on the way there and again on the way back.'],
]

export function HowPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <div className="bg-panel">
          <section className={`${column} pt-10 sm:pt-14 pb-12 sm:pb-16`}>
            <h1 className="display text-[44px] sm:text-[64px] leading-none">How it works</h1>
            <p className="text-[17px] sm:text-[18px] leading-[1.5] text-ink-2 mt-5 max-w-[62ch]">
              A drill is a simulation that runs in your browser. It follows every request through the system, with its waiting, its timeouts and its retries. Your fix is judged by what happens to those requests, not by an AI and not by a list of right answers.
            </p>
            <div className="grid md:grid-cols-2 gap-x-10 gap-y-8 mt-10 sm:mt-12">
              <Minute strip={STRIPS[EXAMPLE.id].broken} title="Before the fix" text="One minute of a drill. Taller bars are longer waits, and red seconds miss the goal." />
              <Minute strip={STRIPS[EXAMPLE.id].fixed} title="After the fix" text="One minute with the right settings. The payment provider still slows down, but Checkout recovers." />
            </div>
          </section>
        </div>

        <div className={`${column} pt-14 sm:pt-20 space-y-14 sm:space-y-20`}>
          <Part title="When you test a fix">
            <p>The whole incident is replayed three times, with different traffic each time. Your fix has to meet the goal in all three, so it cannot pass by luck. The numbers that you see are from the worst run.</p>
            <p>The three runs are the same for everyone, so the same settings always get the same result.</p>
          </Part>

          <Part title="What the simulation does">
            <p>Drills and the systems that you build run in the same simulation.</p>
            <dl className="space-y-5">
              {RULES.map(([name, rule]) => (
                <div key={name} className="grid sm:grid-cols-[150px_1fr] gap-x-6 gap-y-0.5">
                  <dt className="font-semibold text-ink">{name}</dt>
                  <dd>{rule}</dd>
                </div>
              ))}
            </dl>
          </Part>

          <Part title="What it leaves out">
            <p>There is no CPU, memory, bandwidth or autoscaling. It also does not follow the data itself, such as a write that is lost or done twice. How long a piece of work takes is half fixed and half random, which is simpler than any real system.</p>
            <p>So use it to understand why systems fail. Do not use it to decide how many servers you need.</p>
          </Part>

          <Part title="How the drills are checked">
            <p>Every time the code changes, a test replays all {DRILLS.length} drills:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Each drill starts broken, and its fix works.</li>
              <li>{WRONG_TURNS} wrong fixes fail, each of them in the way that its text says.</li>
              <li>Every setting is tried on its own, at every value. It either solves the drill or gets a reason why not.</li>
            </ul>
            <p>
              You can read <a href={`${REPO_URL}/blob/main/src/simulation/engine.ts`} target="_blank" rel="noreferrer" className={link}>the simulation</a> and <a href={`${REPO_URL}/blob/main/src/drills/drills.test.ts`} target="_blank" rel="noreferrer" className={link}>the tests</a>. If something in a drill is wrong, please <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className={link}>open an issue</a>.
            </p>
          </Part>

          <Part title="Who makes it">
            <p>One backend engineer, with AI agents that write most of the code and the text. That is a good reason not to take a drill at its word, and it is why a test replays what each drill says about a fix.</p>
            <p><RouteLink to={{ page: 'home' }} className={link}>See all drills</RouteLink></p>
          </Part>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}

function Minute({ strip, title, text }: { strip: Parameters<typeof OutageStrip>[0]['strip']; title: string; text: string }) {
  return (
    <figure className="m-0">
      <OutageStrip strip={strip} className="w-full h-16" />
      <figcaption className="mt-3 text-[15px] leading-snug text-ink-2"><span className="block font-semibold text-ink">{title}</span>{text}</figcaption>
    </figure>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid lg:grid-cols-[360px_1fr] gap-x-16 gap-y-4">
      <h2 className="display text-[26px] sm:text-[30px] leading-tight">{title}</h2>
      <div className="text-[17px] leading-[1.55] text-ink-2 space-y-4 max-w-[68ch]">{children}</div>
    </section>
  )
}
