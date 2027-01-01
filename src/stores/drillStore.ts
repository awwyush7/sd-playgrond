import { create } from 'zustand'
import type { AppNode, AppEdge } from '../types'
import type { Drill, KnobValue, KnobValues, Verdict } from '../drills/types'
import { applyEdgeKnobs, applyKnobs, initialValues } from '../drills/evaluate'
import { evaluateInBackground } from '../drills/evaluateInBackground'
import { useGraphStore } from './graphStore'
import { useSimulationStore } from './simulationStore'
import { useProgressStore } from './progressStore'
import { trackDrillSolve, trackDrillStart } from '../app/analytics'

export interface Attempt { values: KnobValues; verdict: Verdict }

interface DrillState {
  drill: Drill | null
  values: KnobValues
  attempts: Attempt[]
  hintsShown: number
  answerShown: boolean
  testing: boolean
  // The user's own canvas, put back when the drill closes
  previousGraph: { nodes: AppNode[]; edges: AppEdge[] } | null
}

interface DrillActions {
  open: (drill: Drill) => void
  close: () => void
  setKnob: (id: string, value: KnobValue) => void
  resetKnobs: () => void
  replay: () => void
  test: () => Promise<void>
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
  const links = new Map(applyEdgeKnobs(drill, values).map(e => [e.id, e.data]))
  const { edges, updateEdgeData } = useGraphStore.getState()
  for (const edge of edges) {
    const data = links.get(edge.id)
    if (data && JSON.stringify(data) !== JSON.stringify(edge.data)) updateEdgeData(edge.id, data)
  }
}

export const useDrillStore = create<DrillState & DrillActions>()((set, get) => ({
  drill: null,
  values: {},
  attempts: [],
  hintsShown: 0,
  answerShown: false,
  testing: false,
  previousGraph: null,

  open: drill => {
    const values = initialValues(drill)
    const graph = useGraphStore.getState()
    const previousGraph = get().previousGraph ?? { nodes: graph.nodes, edges: graph.edges }
    useSimulationStore.getState().stopSimulation()
    graph.setGraph(applyKnobs(drill, values), applyEdgeKnobs(drill, values))
    useSimulationStore.getState().startSimulation({ disturbances: drill.disturbances, startAtMs: drill.liveFromMs })
    set({ drill, values, attempts: [], hintsShown: 0, answerShown: false, testing: false, previousGraph })
    trackDrillStart(drill.id)
  },

  close: () => {
    const { previousGraph } = get()
    useSimulationStore.getState().stopSimulation()
    useGraphStore.getState().setGraph(previousGraph?.nodes ?? [], previousGraph?.edges ?? [])
    set({ drill: null, previousGraph: null })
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

  test: async () => {
    const { drill, values, testing } = get()
    if (!drill || testing) return
    set({ testing: true })
    const verdict = await evaluateInBackground(drill, values)
    if (get().drill !== drill) return  // the user left while the replays were running
    set(s => ({ testing: false, attempts: [...s.attempts, { values, verdict }] }))
    const solvedBefore = useProgressStore.getState().progress[drill.id]?.solved ?? false
    useProgressStore.getState().recordTest(drill.id, verdict.passed)
    if (verdict.passed) {
      // The first solve counts every test up to it, on any visit. A repeat counts this visit only.
      const tries = solvedBefore ? get().attempts.length : (useProgressStore.getState().progress[drill.id]?.tries ?? 1)
      trackDrillSolve(drill.id, tries, !solvedBefore)
    }
    // Start the live system over, or it would show the backlog from before the fix for a while
    if (verdict.passed) get().replay()
  },

  showHint: () => {
    const { drill, hintsShown } = get()
    if (!drill) return
    set({ hintsShown: hintsShown + 1 })
    useProgressStore.getState().recordHints(drill.id, hintsShown + 1)
  },

  showAnswer: () => {
    const { drill } = get()
    if (!drill) return
    set({ answerShown: true })
    useProgressStore.getState().recordAnswer(drill.id)
  },
}))
