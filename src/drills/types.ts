import type { AppNode, AppEdge, Disturbance } from '../types'
import type { Strip } from './strip'

export type KnobValue = number | string
export type KnobValues = Record<string, KnobValue>

interface KnobBase {
  id: string
  nodeIds: string[]   // every node the setting applies to
  edgeIds?: string[]  // or every link, when the setting belongs to a link
  field: string       // key in that node's config, or in the link's data
  label: string
  where: string       // the node name the user sees
}

export interface NumberKnob extends KnobBase {
  kind: 'number'
  initial: number
  min: number
  max: number
  step: number
  unit?: string
}

export interface ChoiceKnob extends KnobBase {
  kind: 'choice'
  initial: string
  options: Array<{ value: string; label: string }>
}

export type Knob = NumberKnob | ChoiceKnob

export interface Drill {
  id: string
  title: string
  concept: string       // what the drill teaches; only shown once it is solved, because it gives the cause away
  level: 'Warm-up' | 'Medium' | 'Hard'
  minutes: number
  summary: string       // one line on the home page; must not give the cause away
  alert: string         // the page the on-call engineer receives
  context: string[]     // facts the engineer would already know
  graph: { nodes: AppNode[]; edges: AppEdge[] }
  disturbances: Disturbance[]
  liveFromMs: number    // the canvas opens at this moment, with the system already failing
  knobs: Knob[]
  goal: { minSuccessPct: number; maxP99Ms: number; fromMs: number; untilMs: number; text: string }
  fix: KnobValues      // one set of settings that solves it; there may be others
  hints: string[]
  debrief: {
    cause: string
    fix: string
    traps: Array<{ tried: string; result: string }>
    reading: { title: string; url: string }
  }
}

export interface Verdict {
  passed: boolean
  successPct: number
  p99Ms: number
  failedOn: Array<'success' | 'latency'>
  strip: Strip  // what the incident looks like with these settings
}
