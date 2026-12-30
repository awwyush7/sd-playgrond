import { useDrillStore, type Attempt } from '../../stores/drillStore'
import { useSimulationStore } from '../../stores/simulationStore'
import { DRILLS } from '../../drills'
import type { Drill, Knob, KnobValue, KnobValues } from '../../drills/types'
import { LiveChart } from './LiveChart'

const ATTEMPTS_BEFORE_ANSWER = 3

const primaryButton = 'rounded-md bg-white text-black text-[13px] font-medium px-3 py-2 hover:bg-white/85'
const plainButton = 'rounded-md border border-white/20 text-white/80 text-[13px] px-3 py-2 hover:border-white/40 hover:text-white'

function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`
}

// Rounds down, so 99.49% is never shown as reaching a 99.5% goal
function formatPct(pct: number): string {
  return `${Math.floor(pct * 10) / 10}%`
}

function describe(drill: Drill, values: KnobValues): string {
  const changed = drill.knobs.filter(k => values[k.id] !== k.initial).map(k => {
    const value = values[k.id]
    const text = k.kind === 'choice' ? k.options.find(o => o.value === value)?.label : `${value}${k.unit ?? ''}`
    return `${k.label}: ${text}`
  })
  return changed.length > 0 ? changed.join(', ') : 'No changes'
}

export function DrillPanel({ drill }: { drill: Drill }) {
  const { values, attempts, hintsShown, answerShown, close, setKnob, resetKnobs, replay, test, showHint, showAnswer } = useDrillStore()
  const last = attempts.at(-1)
  const passed = attempts.some(a => a.verdict.passed)

  return (
    <aside className="w-full md:w-[380px] flex-1 md:flex-none min-h-0 overflow-y-auto border-t md:border-t-0 md:border-l border-white/10 bg-[#121317] p-5 text-[14px] leading-relaxed text-white/75 space-y-6">
      <header>
        <button onClick={close} className="text-[13px] text-white/60 hover:text-white mb-3">← All drills</button>
        <h1 className="text-[20px] font-semibold text-white leading-snug">{drill.title}</h1>
        <p className="mt-2">{drill.alert}</p>
        <ul className="mt-3 space-y-1.5 list-disc pl-4 text-white/65">
          {drill.context.map(fact => <li key={fact}>{fact}</li>)}
        </ul>
      </header>

      <section>
        <Heading>Your goal</Heading>
        <p>{drill.goal.text}</p>
      </section>

      <LiveSection drill={drill} onReplay={replay} />

      <section>
        <div className="flex items-baseline justify-between">
          <Heading>What you can change</Heading>
          <button onClick={resetKnobs} className="text-[12px] text-white/60 hover:text-white">Reset</button>
        </div>
        <div className="space-y-4">
          {drill.knobs.map(knob => (
            <KnobControl key={knob.id} knob={knob} value={values[knob.id]} onChange={v => setKnob(knob.id, v)} />
          ))}
        </div>
        <button onClick={test} className={`${primaryButton} w-full mt-5`}>Test this fix</button>
        <p className="text-[12px] text-white/50 mt-2">This replays the whole incident with your settings, three times with different traffic.</p>
      </section>

      <div aria-live="polite">{last && <Result drill={drill} attempt={last} />}</div>

      {attempts.length > 1 && (
        <section>
          <Heading>Earlier attempts</Heading>
          <ol className="space-y-2 text-[13px]">
            {attempts.slice(0, -1).map((a, i) => (
              <li key={i}>
                <span className="text-white/85">{describe(drill, a.values)}</span><br />
                <span className="text-white/55">{formatPct(a.verdict.successPct)} succeeded, p99 {formatMs(a.verdict.p99Ms)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!passed && !answerShown && (
        <section>
          <Heading>Stuck?</Heading>
          <ol className="space-y-2 list-decimal pl-4">
            {drill.hints.slice(0, hintsShown).map(hint => <li key={hint}>{hint}</li>)}
          </ol>
          <div className="flex gap-2 mt-2">
            {hintsShown < drill.hints.length && <button onClick={showHint} className={plainButton}>Show a hint</button>}
            {attempts.length >= ATTEMPTS_BEFORE_ANSWER && <button onClick={showAnswer} className={plainButton}>Show the answer</button>}
          </div>
        </section>
      )}

      {(passed || answerShown) && <Debrief drill={drill} />}
    </aside>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[13px] font-semibold text-white mb-2">{children}</h2>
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
        <button onClick={onReplay} className="text-[12px] text-white/60 hover:text-white">Replay from the start</button>
      </div>
      <div className="space-y-4">
        <LiveChart title="Requests that succeed" points={success} goal={minSuccessPct} goalLabel={`${minSuccessPct}% or more`} max={100} format={formatPct} />
        <LiveChart title="p99 latency of those requests" points={latency} goal={maxP99Ms} goalLabel={`${maxP99Ms}ms or less`} max={Math.max(maxP99Ms * 2, ...latency.map(p => p.value ?? 0))} format={formatMs} />
      </div>
    </section>
  )
}

function KnobControl({ knob, value, onChange }: { knob: Knob; value: KnobValue; onChange: (value: KnobValue) => void }) {
  const id = `knob-${knob.id}`
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-white/85">
          {knob.label} <span className="block text-[12px] text-white/50">{knob.where}</span>
        </label>
        {knob.kind === 'number' && <span className="text-white tabular-nums">{value}{knob.unit}</span>}
      </div>
      {knob.kind === 'number' ? (
        <input
          id={id} type="range" min={knob.min} max={knob.max} step={knob.step} value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="w-full mt-1 accent-white h-6"
        />
      ) : (
        <select
          id={id} value={value} onChange={e => onChange(e.target.value)}
          className="w-full mt-1.5 rounded-md bg-[#1b1c21] border border-white/20 px-2 py-2 text-white"
        >
          {knob.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
    </div>
  )
}

function Result({ drill, attempt }: { drill: Drill; attempt: Attempt }) {
  const { passed, successPct, p99Ms, failedOn } = attempt.verdict
  const { minSuccessPct, maxP99Ms } = drill.goal
  return (
    <section className={`rounded-md border p-4 ${passed ? 'border-emerald-400/50' : 'border-orange-400/50'}`}>
      <h2 className="text-[15px] font-semibold text-white">{passed ? '✓ Fixed' : '✕ Not fixed yet'}</h2>
      <p className="text-[13px] text-white/60">{describe(drill, attempt.values)}</p>
      <dl className="mt-3 grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-1 text-[13px]">
        <dt>Succeeded</dt>
        <dd className="text-white tabular-nums">{formatPct(successPct)}</dd>
        <dd className="text-white/55">{failedOn.includes('success') ? 'needs' : 'meets'} {minSuccessPct}%</dd>
        <dt>p99 latency</dt>
        <dd className="text-white tabular-nums">{formatMs(p99Ms)}</dd>
        <dd className="text-white/55">{failedOn.includes('latency') ? 'needs' : 'meets'} {maxP99Ms}ms</dd>
      </dl>
      <p className="text-[12px] text-white/50 mt-2">These are the numbers from the worst of the three runs.</p>
    </section>
  )
}

function Debrief({ drill }: { drill: Drill }) {
  const open = useDrillStore(s => s.open)
  const next = DRILLS[DRILLS.findIndex(d => d.id === drill.id) + 1]
  const { cause, fix, traps, reading } = drill.debrief
  return (
    <section className="space-y-4">
      <div><Heading>What happened</Heading><p>{cause}</p></div>
      <div><Heading>Why the fix works</Heading><p>{fix}</p></div>
      <div>
        <Heading>What does not work</Heading>
        <dl className="space-y-2">
          {traps.map(t => (
            <div key={t.tried}><dt className="text-white/90">{t.tried}</dt><dd className="text-white/65">{t.result}</dd></div>
          ))}
        </dl>
      </div>
      <p>Read more: <a href={reading.url} target="_blank" rel="noreferrer" className="text-white underline underline-offset-2">{reading.title}</a></p>
      {next && <button onClick={() => open(next)} className={plainButton}>Next drill: {next.title}</button>}
    </section>
  )
}
