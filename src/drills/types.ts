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

// What a setting must be for an explanation to apply. 'up' and 'down' are compared with the value the
// drill starts with, a pair of numbers means from the first to the second, and `above` and `atMost`
// name another setting to compare with. Settings that are not named can have any value.
export type Condition = KnobValue | 'up' | 'down' | [number, number] | { above: string } | { atMost: string }
export type Pattern = Record<string, Condition>

// A change that does not solve the drill, and the reason
export interface WrongTurn {
  tried: string                     // what someone would say they did
  result: string                    // must be true for every attempt that `when` matches
  when: Pattern | Pattern[]         // with a list, one of them is enough
  example: KnobValues               // one such attempt. drills.test.ts replays it
  failsOn: Verdict['failedOn']      // how the example fails
}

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
  wrongTurns: WrongTurn[]  // more of them, for attempts that are too unlikely for the debrief
  debrief: {
    cause: string
    fix: string
    traps: WrongTurn[]     // the tempting ones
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
