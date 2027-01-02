import type { AppEdge, AppNode, NodeConfig } from '../types'
import { createSimulation, percentile, type RequestResult } from '../simulation/engine'
import { stripOf, type Strip } from './strip'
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

export function applyEdgeKnobs(drill: Drill, values: KnobValues): AppEdge[] {
  return drill.graph.edges.map(edge => {
    const patch: Record<string, unknown> = {}
    for (const knob of drill.knobs) {
      if (knob.edgeIds?.includes(edge.id)) patch[knob.field] = values[knob.id] ?? knob.initial
    }
    return Object.keys(patch).length === 0 ? edge : { ...edge, data: { ...edge.data, ...patch } }
  })
}

// Replays the whole incident with the given settings. Every seed must meet the goal, so a fix
// cannot pass on lucky traffic. The numbers reported are from the worst seed, the strip is from the first.
export function evaluate(drill: Drill, values: KnobValues): Verdict {
  const nodes = applyKnobs(drill, values)
  const edges = applyEdgeKnobs(drill, values)
  const { fromMs, untilMs, minSuccessPct, maxP99Ms } = drill.goal
  let successPct = 100
  let p99Ms = 0
  let strip: Strip = []

  for (const seed of SEEDS) {
    const latencies: number[] = []
    let failed = 0
    const all: RequestResult[] = []
    createSimulation({
      nodes, edges, disturbances: drill.disturbances, seed,
      onResult: r => {
        if (seed === SEEDS[0]) all.push(r)
        if (r.startedAt < fromMs || r.startedAt >= untilMs) return
        latencies.push(r.latency)  // a failure counts with the time the user waited for it
        if (!r.ok) failed++
      },
    }).advanceTo(untilMs + SETTLE_MS)

    if (seed === SEEDS[0]) strip = stripOf(all, drill.goal)
    successPct = Math.min(successPct, latencies.length > 0 ? 100 * (1 - failed / latencies.length) : 0)
    p99Ms = Math.max(p99Ms, percentile(latencies, 0.99))
  }

  const failedOn: Verdict['failedOn'] = []
  if (successPct < minSuccessPct) failedOn.push('success')
  if (p99Ms > maxP99Ms) failedOn.push('latency')
  return { passed: failedOn.length === 0, successPct, p99Ms: Math.round(p99Ms), failedOn, strip }
}
