import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'
import type { TraceOutcome } from '../../types'
import { formatMs } from '../../utils/format'
import { outline } from '../layout/buttons'

const OUTCOMES: Record<TraceOutcome, { label: string; color: string }> = {
  forwarded: { label: 'Passed on', color: 'text-ink' },
  processed: { label: 'Answered', color: 'text-ok-ink' },
  'cache-hit': { label: 'Found in the cache', color: 'text-ok-ink' },
  'cache-miss': { label: 'Not in the cache', color: 'text-warn-ink' },
  queued: { label: 'Waiting', color: 'text-warn-ink' },
  dropped: { label: 'Dropped', color: 'text-fail-ink' },
  error: { label: 'Failed', color: 'text-fail-ink' },
}

// Follows one request through the system, step by step
export function InspectPanel() {
  const trace = useSimulationStore(s => s.inspectTrace)
  const index = useSimulationStore(s => s.inspectStepIndex)
  const { nextStep, prevStep } = useSimulationStore.getState()
  const step = trace?.[index]
  const name = useGraphStore(s => s.nodes.find(n => n.id === step?.nodeId)?.data.label)
  if (!trace || !step) return null

  const { label, color } = OUTCOMES[step.outcome]
  const button = `${outline} h-10 px-4 text-[14px]`
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-line bg-page px-5 py-3.5 flex-shrink-0">
      <div className="flex-1 min-w-[240px]" aria-live="polite">
        <p className="text-[16px] font-semibold">{name ?? step.nodeId}<span className={`ml-3 font-medium ${color}`}>{label}</span></p>
        <p className="text-[14px] text-ink-2 mt-0.5">{step.decision}</p>
      </div>
      <p className="font-mono text-[13px] text-ink-2">{formatMs(step.cumulativeLatencyMs)} so far</p>
      <div className="flex items-center gap-2">
        <button onClick={prevStep} disabled={index === 0} className={button}>Back</button>
        <button onClick={nextStep} disabled={index === trace.length - 1} className={button}>Next</button>
        <span className="text-[14px] text-ink-2 tabular-nums ml-2">Step {index + 1} of {trace.length}</span>
      </div>
    </div>
  )
}
