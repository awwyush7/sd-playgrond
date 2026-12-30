import { create } from 'zustand'
import type { AppNode, AppEdge } from '../types'
import type { Drill, KnobValue, KnobValues, Verdict } from '../drills/types'
import { applyKnobs, evaluate, initialValues } from '../drills/evaluate'
import { useGraphStore } from './graphStore'
import { useSimulationStore } from './simulationStore'

const SOLVED_KEY = 'sd-playground-solved-drills'

function readSolved(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SOLVED_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter(v => typeof v === 'string') : []
  } catch { return [] }
}

function saveSolved(ids: string[]) {
  try { localStorage.setItem(SOLVED_KEY, JSON.stringify(ids)) } catch { /* storage is blocked or full */ }
}

function setDrillInUrl(id: string | null) {
  try {
    window.history.replaceState(null, '', id ? `?drill=${id}` : window.location.pathname)
  } catch { /* sandboxed frames refuse this; only the shareable link is lost */ }
}

export interface Attempt { values: KnobValues; verdict: Verdict }

interface DrillState {
  drill: Drill | null
  values: KnobValues
  attempts: Attempt[]
  hintsShown: number
  answerShown: boolean
  solved: string[]
  // The user's own canvas, put back when the drill closes
  previousGraph: { nodes: AppNode[]; edges: AppEdge[] } | null
}

interface DrillActions {
  open: (drill: Drill) => void
  close: () => void
  setKnob: (id: string, value: KnobValue) => void
  resetKnobs: () => void
  replay: () => void
  test: () => void
  showHint: () => void
  showAnswer: () => void
}

function pushToCanvas(drill: Drill, values: KnobValues) {
  const configs = new Map(applyKnobs(drill, values).map(n => [n.id, n.data.config]))
  const { nodes, updateNodeConfig } = useGraphStore.getState()
  for (const node of nodes) {
    const config = configs.get(node.id)
    if (config && JSON.stringify(config) !== JSON.stringify(node.data.config)) updateNodeConfig(node.id, config)
  }
}

export const useDrillStore = create<DrillState & DrillActions>()((set, get) => ({
  drill: null,
  values: {},
  attempts: [],
  hintsShown: 0,
  answerShown: false,
  solved: readSolved(),
  previousGraph: null,

  open: drill => {
    const values = initialValues(drill)
    const graph = useGraphStore.getState()
    const previousGraph = get().previousGraph ?? { nodes: graph.nodes, edges: graph.edges }
    useSimulationStore.getState().stopSimulation()
    graph.setGraph(applyKnobs(drill, values), drill.graph.edges)
    useSimulationStore.getState().startSimulation({ disturbances: drill.disturbances, startAtMs: drill.liveFromMs })
    set({ drill, values, attempts: [], hintsShown: 0, answerShown: false, previousGraph })
    setDrillInUrl(drill.id)
  },

  close: () => {
    const { previousGraph } = get()
    useSimulationStore.getState().stopSimulation()
    useGraphStore.getState().setGraph(previousGraph?.nodes ?? [], previousGraph?.edges ?? [])
    set({ drill: null, previousGraph: null })
    setDrillInUrl(null)
  },

  setKnob: (id, value) => {
    const { drill, values } = get()
    if (!drill) return
    const next = { ...values, [id]: value }
    set({ values: next })
    pushToCanvas(drill, next)
  },

  resetKnobs: () => {
    const { drill } = get()
    if (!drill) return
    const values = initialValues(drill)
    set({ values })
    pushToCanvas(drill, values)
  },

  replay: () => {
    const { drill } = get()
    if (drill) useSimulationStore.getState().startSimulation({ disturbances: drill.disturbances })
  },

  test: () => {
    const { drill, values, attempts, solved } = get()
    if (!drill) return
    const verdict = evaluate(drill, values)
    set({ attempts: [...attempts, { values, verdict }] })
    if (verdict.passed && !solved.includes(drill.id)) {
      const next = [...solved, drill.id]
      set({ solved: next })
      saveSolved(next)
    }
  },

  showHint: () => set(s => ({ hintsShown: s.hintsShown + 1 })),
  showAnswer: () => set({ answerShown: true }),
}))
