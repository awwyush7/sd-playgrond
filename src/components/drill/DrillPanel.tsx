import { useEffect, useRef } from 'react'
import { useDrillStore, type Attempt } from '../../stores/drillStore'
import { useSimulationStore } from '../../stores/simulationStore'
import { useProgressStore } from '../../stores/progressStore'
import { DRILLS } from '../../drills'
import { explainAttempt } from '../../drills/explain'
import type { Drill, Knob, KnobValue, KnobValues } from '../../drills/types'
import { formatMs, formatPct } from '../../utils/format'
import { outline, solid } from '../layout/buttons'
import { RouteLink } from '../layout/RouteLink'
import { OutageStrip } from '../system/OutageStrip'
import { LiveChart } from './LiveChart'
import { ShareResult } from './ShareResult'

const ATTEMPTS_BEFORE_ANSWER = 3

const plainButton = `${outline} text-[14px] px-3.5 py-2`

function formatKnob(value: KnobValue, unit?: string): string {
  return unit === 'ms' && Number(value) >= 1000 ? `${Number(value) / 1000}s` : `${value}${unit ?? ''}`
}

const changedKnobs = (drill: Drill, values: KnobValues) => drill.knobs.filter(k => values[k.id] !== k.initial)

function describe(drill: Drill, values: KnobValues): string {
  const changed = changedKnobs(drill, values).map(k => {
    const value = values[k.id]
    const text = k.kind === 'choice' ? k.options.find(o => o.value === value)?.label : formatKnob(value, k.unit)
    return `${k.label}: ${text}`
  })
  return changed.length > 0 ? changed.join(', ') : 'No changes'
}

function reasonsFor(drill: Drill, values: KnobValues): string[] {
  if (changedKnobs(drill, values).length === 0) return ['You have not changed anything yet. This is the incident as it happened.']
  const reasons = explainAttempt(drill, values)
  return reasons.length > 0 ? reasons : ['No single reason fits this mix of settings. Change one at a time to see what each of them does.']
}

export function DrillPanel({ drill }: { drill: Drill }) {
  const { values, attempts, hintsShown, answerShown, testing, setKnob, resetKnobs, replay, test, showHint, showAnswer } = useDrillStore()
  const last = attempts.at(-1)
  const passed = attempts.some(a => a.verdict.passed)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (attempts.length > 0) resultRef.current?.scrollIntoView({ block: 'start' })
  }, [attempts.length])

  return (
    <section aria-label="The drill" className="w-full min-w-0 md:w-[380px] lg:w-[420px] flex-1 md:flex-none min-h-0 flex flex-col bg-page text-[16px] leading-[1.5] text-ink-2">
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6 space-y-8">
        <header>
          <RouteLink to={{ page: 'home' }} className="inline-block text-[14px] hover:text-ink mb-4">← All drills</RouteLink>
          <h1 className="display text-[30px] text-ink leading-[1.05]">{drill.title}</h1>
          <p className="mt-4 text-ink">{drill.alert}</p>
          <ul className="mt-4 space-y-1.5 list-disc pl-5">
            {drill.context.map(fact => <li key={fact}>{fact}</li>)}
          </ul>
        </header>

        <section>
          <Heading>Your goal</Heading>
          <p className="text-ink">{drill.goal.text}</p>
        </section>

        <LiveSection drill={drill} onReplay={replay} />

        <section>
          <div className="flex items-baseline justify-between">
            <Heading>What you can change</Heading>
            <button onClick={resetKnobs} className="text-[13px] text-ink-2 hover:text-ink">Reset</button>
          </div>
          <div className="space-y-5">
            {drill.knobs.map(knob => (
              <KnobControl key={knob.id} knob={knob} value={values[knob.id]} onChange={v => setKnob(knob.id, v)} />
            ))}
          </div>
        </section>

        <div ref={resultRef} aria-live="polite" className="scroll-mt-5">{last && <Result drill={drill} attempt={last} />}</div>

        {(passed || answerShown) && <Debrief drill={drill} />}

        {!passed && !answerShown && (
          <section>
            <Heading>Stuck?</Heading>
            <ol className="space-y-2 list-decimal pl-5">
              {drill.hints.slice(0, hintsShown).map(hint => <li key={hint}>{hint}</li>)}
            </ol>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {hintsShown < drill.hints.length && <button onClick={showHint} className={plainButton}>{hintsShown === 0 ? 'Show a hint' : 'Show another hint'}</button>}
              {attempts.length >= ATTEMPTS_BEFORE_ANSWER
                ? <button onClick={showAnswer} className={plainButton}>Show the answer</button>
                : <span className="text-[13px] text-ink-3">You can see the answer after {ATTEMPTS_BEFORE_ANSWER} tests.</span>}
            </div>
          </section>
        )}

        {attempts.length > 1 && (
          <section>
            <Heading>Earlier attempts</Heading>
            <ol className="space-y-2 text-[14px]">
              {attempts.slice(0, -1).map((a, i) => (
                <li key={i}>
                  <span className="text-ink">{describe(drill, a.values)}</span><br />
                  <span className="text-ink-3">{formatPct(a.verdict.successPct)} succeeded, p99 {formatMs(a.verdict.p99Ms)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <div className="flex-shrink-0 border-t border-line px-6 py-4">
        <button onClick={() => void test()} disabled={testing} className={`${solid} w-full h-12 text-[16px]`}>
          {testing ? 'Replaying the incident three times…' : 'Test this fix'}
        </button>
        <p className="text-[14px] mt-2.5 max-md:hidden">
          Replays the whole incident three times, with different traffic each time. <RouteLink to={{ page: 'how' }} className="underline underline-offset-4 decoration-line-strong hover:text-ink hover:decoration-ink">How it works</RouteLink>
        </p>
      </div>
    </section>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[17px] font-semibold text-ink mb-2">{children}</h2>
}

function LiveSection({ drill, onReplay }: { drill: Drill; onReplay: () => void }) {
  const history = useSimulationStore(s => s.history)
  const success = history.map(h => {
    const total = h.succeeded + h.failed
    return { second: h.second, value: total > 0 ? (100 * h.succeeded) / total : null }
  })
  const latency = history.map(h => ({ second: h.second, value: h.p99Latency }))
  const { minSuccessPct, maxP99Ms } = drill.goal

  return (
    <section>
      <div className="flex items-baseline justify-between">
        <Heading>Last 60 seconds</Heading>
        <button onClick={onReplay} className="text-[13px] text-ink-2 hover:text-ink">Replay from the start</button>
      </div>
      <div className="space-y-6">
        <LiveChart missed={v => v < minSuccessPct} title="Requests that succeed" points={success} goal={minSuccessPct} goalLabel={`${minSuccessPct}% or more`} max={100} format={formatPct} />
        <LiveChart missed={v => v > maxP99Ms} title="p99 latency of those requests" note="99 of 100 requests are faster than p99." points={latency} goal={maxP99Ms} goalLabel={`${formatMs(maxP99Ms)} or less`} max={Math.max(maxP99Ms * 2, ...latency.map(p => p.value ?? 0))} format={formatMs} />
      </div>
    </section>
  )
}

function KnobControl({ knob, value, onChange }: { knob: Knob; value: KnobValue; onChange: (value: KnobValue) => void }) {
  const id = `knob-${knob.id}`
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-ink leading-snug">
          {knob.label} <span className="block text-[14px] text-ink-2">{knob.where}</span>
        </label>
        {knob.kind === 'number' && <span className="text-ink font-semibold tabular-nums">{formatKnob(value, knob.unit)}</span>}
      </div>
      {knob.kind === 'number' ? (
        <input
          id={id} type="range" min={knob.min} max={knob.max} step={knob.step} value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="w-full mt-1.5 h-6"
        />
      ) : (
        <select
          id={id} value={value} onChange={e => onChange(e.target.value)}
          className="w-full mt-2 h-10 rounded-[5px] bg-plate border border-line-strong px-2.5 text-[15px] text-ink"
        >
          {knob.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
    </div>
  )
}

function Result({ drill, attempt }: { drill: Drill; attempt: Attempt }) {
  const { passed, successPct, p99Ms, failedOn, strip } = attempt.verdict
  const { minSuccessPct, maxP99Ms } = drill.goal
  const rows = [
    { name: 'Succeeded', value: formatPct(successPct), goal: `${minSuccessPct}%`, missed: failedOn.includes('success') },
    { name: 'p99 latency', value: formatMs(p99Ms), goal: formatMs(maxP99Ms), missed: failedOn.includes('latency') },
  ]
  return (
    <section className="rounded-[6px] bg-panel p-5">
      <h2 className={`display text-[24px] leading-tight ${passed ? 'text-ok-ink' : 'text-fail-ink'}`}>{passed ? '✓ Fixed' : '✕ Not fixed yet'}</h2>
      <p className="text-[14px] mt-1">{describe(drill, attempt.values)}</p>
      {!passed && (
        <div className="mt-4 space-y-2 text-ink">
          <h3 className="text-[15px] font-semibold">Why this is not enough</h3>
          {reasonsFor(drill, attempt.values).map(reason => <p key={reason}>{reason}</p>)}
        </div>
      )}
      <OutageStrip strip={strip} className="w-full h-12 mt-4" />
      <p className="text-[13px] mt-1.5">The first minute of one run with your settings. Red seconds miss the goal.</p>
      <dl className="mt-4 grid grid-cols-[1fr_auto_auto] gap-x-5 gap-y-1 text-[15px]">
        {rows.map(row => (
          <div key={row.name} className="contents">
            <dt>{row.name}</dt>
            <dd className={`font-semibold tabular-nums ${row.missed ? 'text-fail-ink' : 'text-ink'}`}>{row.value}</dd>
            <dd>{row.missed ? 'needs' : 'meets'} {row.goal}</dd>
          </div>
        ))}
      </dl>
      <p className="text-[13px] mt-3">These two numbers are from the worst of the three runs.</p>
    </section>
  )
}

function Debrief({ drill }: { drill: Drill }) {
  const progress = useProgressStore(s => s.progress)
  const mine = progress[drill.id]
  const start = DRILLS.findIndex(d => d.id === drill.id)
  // The next unsolved drill after this one, going round to the beginning
  const next = [...DRILLS.slice(start + 1), ...DRILLS.slice(0, start)].find(d => !progress[d.id]?.solved)
  const { cause, fix, traps, reading } = drill.debrief
  return (
    <section className="space-y-5">
      <h2 className="display text-[26px] leading-tight text-ink">{drill.concept}</h2>
      <div><Heading>What happened</Heading><p>{cause}</p></div>
      <div><Heading>Why the fix works</Heading><p>{fix}</p></div>
      <div>
        <Heading>What does not work</Heading>
        <dl className="space-y-2">
          {traps.map(t => (
            <div key={t.tried}><dt className="text-ink">{t.tried}</dt><dd className="text-ink-2">{t.result}</dd></div>
          ))}
        </dl>
      </div>
      <p>Read more: <a href={reading.url} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4 decoration-line-strong hover:decoration-ink">{reading.title}</a></p>
      <div className="flex flex-wrap gap-2">
        {next && <RouteLink to={{ page: 'drill', id: next.id }} className={`${solid} text-[15px] px-4 py-2.5`}>Next: {next.title}</RouteLink>}
        {mine?.solved && <ShareResult drill={drill} progress={mine} />}
        <RouteLink to={{ page: 'progress' }} className={`${outline} text-[15px] px-4 py-2.5`}>Your progress</RouteLink>
      </div>
    </section>
  )
}
