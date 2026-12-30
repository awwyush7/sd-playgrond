import type { AppNode, NodeConfig } from '../types'
import { createSimulation, percentile } from '../simulation/engine'
import type { Drill, KnobValues, Verdict } from './types'

const SEEDS = [11, 23, 47]
const SETTLE_MS = 10_000  // lets the last requests in the window finish or time out

export function initialValues(drill: Drill): KnobValues {
  return Object.fromEntries(drill.knobs.map(k => [k.id, k.initial]))
}

export function applyKnobs(drill: Drill, values: KnobValues): AppNode[] {
  return drill.graph.nodes.map(node => {
    const patch: Record<string, unknown> = {}
    for (const knob of drill.knobs) {
      if (knob.nodeIds.includes(node.id)) patch[knob.field] = values[knob.id] ?? knob.initial
    }
    return { ...node, data: { ...node.data, config: { ...node.data.config, ...patch } as NodeConfig } }
  })
}

// Replays the whole incident with the given settings. Every seed must meet the goal, so a fix
// cannot pass on lucky traffic. The numbers reported are from the worst seed.
export function evaluate(drill: Drill, values: KnobValues): Verdict {
  const nodes = applyKnobs(drill, values)
  const { fromMs, untilMs, minSuccessPct, maxP99Ms } = drill.goal
  let successPct = 100
  let p99Ms = 0

  for (const seed of SEEDS) {
    const latencies: number[] = []
    let failed = 0
    createSimulation({
      nodes, edges: drill.graph.edges, disturbances: drill.disturbances, seed,
      onResult: r => {
        if (r.startedAt < fromMs || r.startedAt >= untilMs) return
        latencies.push(r.latency)  // a failure counts with the time the user waited for it
        if (!r.ok) failed++
      },
    }).advanceTo(untilMs + SETTLE_MS)

    successPct = Math.min(successPct, latencies.length > 0 ? 100 * (1 - failed / latencies.length) : 0)
    p99Ms = Math.max(p99Ms, percentile(latencies, 0.99))
  }

  const failedOn: Verdict['failedOn'] = []
  if (successPct < minSuccessPct) failedOn.push('success')
  if (p99Ms > maxP99Ms) failedOn.push('latency')
  return { passed: failedOn.length === 0, successPct, p99Ms: Math.round(p99Ms), failedOn }
}
