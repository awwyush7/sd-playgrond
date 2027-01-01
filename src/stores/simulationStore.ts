import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type {
  SimulationStatus,
  AnimatedPacket,
  NodeMetrics,
  HistoryPoint,
  Disturbance,
  TraceStep,
  AppNode,
  AppEdge,
} from '../types'
import { createSimulation } from '../simulation/engine'
import { buildTrace } from '../simulation/inspector'
import { useGraphStore } from './graphStore'

const TICK_MS = 100
const TRANSIT_MS = 450
const FAILURE_VISIBLE_MS = 600
const MAX_DOTS_PER_EDGE_PER_TICK = 1
// A tick has 100ms. Retries on top of retries can multiply into more work than any browser can do.
const MAX_EVENTS_PER_TICK = 60_000

interface StartOptions {
  disturbances?: Disturbance[]
  startAtMs?: number  // skip ahead, so the canvas opens in the middle of an incident
}

interface SimulationState {
  status: SimulationStatus
  packets: AnimatedPacket[]
  metrics: Map<string, NodeMetrics>
  edgeTraffic: Map<string, number>  // calls per second over the last second
  history: HistoryPoint[]
  succeededCount: number
  failedCount: number
  simSpeed: number  // simulated seconds per real second
  inspectTrace: TraceStep[] | null
  inspectStepIndex: number
  tickIntervalRef: ReturnType<typeof setInterval> | null
  tooMuch: boolean  // the last run was stopped because it was more than the browser can simulate
}

interface SimulationActions {
  startSimulation: (options?: StartOptions) => void
  stopSimulation: () => void
  startInspect: () => void
  exitInspect: () => void
  nextStep: () => void
  prevStep: () => void
  setSimSpeed: (speed: number) => void
}

export type SimulationStore = SimulationState & SimulationActions

const EMPTY_RUN = {
  packets: [] as AnimatedPacket[],
  metrics: new Map<string, NodeMetrics>(),
  edgeTraffic: new Map<string, number>(),
  history: [] as HistoryPoint[],
  succeededCount: 0,
  failedCount: 0,
}

export const useSimulationStore = create<SimulationStore>()(
  subscribeWithSelector((set, get) => ({
    status: 'idle',
    ...EMPTY_RUN,
    simSpeed: 1.0,
    inspectTrace: null,
    inspectStepIndex: 0,
    tickIntervalRef: null,
    tooMuch: false,

    startSimulation: ({ disturbances, startAtMs = 0 } = {}) => {
      const existing = get().tickIntervalRef
      if (existing !== null) clearInterval(existing)

      let { nodes, edges } = useGraphStore.getState()
      if (useGraphStore.getState().validationErrors.some(e => e.type === 'error')) return

      let live = false
      let nextId = 0
      let fresh: AnimatedPacket[] = []
      const drawn = new Map<string, number>()  // dots already added this tick, per edge or node
      let calls: Array<{ at: number; edgeId: string }> = []

      function draw(key: string, limit: number, packet: Omit<AnimatedPacket, 'id' | 'startedAt' | 'transitMs'>) {
        const count = drawn.get(key) ?? 0
        if (!live || count >= limit) return
        drawn.set(key, count + 1)
        const offset = Math.random() * TICK_MS  // spreads dots that belong to the same tick
        fresh.push({ ...packet, id: nextId++, startedAt: Date.now() + offset, transitMs: TRANSIT_MS / Math.max(1, get().simSpeed) })
      }

      const sim = createSimulation({
        nodes, edges, disturbances,
        seed: Math.floor(Math.random() * 2 ** 31),
        onHop: hop => {
          if (live) calls.push({ at: sim.now, edgeId: hop.edgeId })
          draw(hop.edgeId, MAX_DOTS_PER_EDGE_PER_TICK, {
            nodeId: hop.targetNodeId, edgeId: hop.edgeId, kind: hop.isRetry ? 'retry' : 'request',
          })
        },
        onNodeFailure: nodeId => draw(nodeId, 1, { nodeId, edgeId: null, kind: 'failure' }),
      })
      sim.advanceTo(startAtMs)
      live = true

      const publish = () => {
        const now = Date.now()
        calls = calls.filter(c => c.at > sim.now - 1000)
        const edgeTraffic = new Map<string, number>()
        // In the first second there is less than a second to count, so the count is scaled up
        const seconds = Math.min(1, Math.max(TICK_MS, sim.now - startAtMs) / 1000)
        for (const { edgeId } of calls) edgeTraffic.set(edgeId, (edgeTraffic.get(edgeId) ?? 0) + 1 / seconds)
        const visible = get().packets.filter(p =>
          now - p.startedAt < (p.kind === 'failure' ? FAILURE_VISIBLE_MS : p.transitMs))
        set({
          packets: [...visible, ...fresh],
          metrics: sim.metrics(),
          edgeTraffic,
          history: sim.history(),
          succeededCount: sim.succeeded,
          failedCount: sim.failed,
        })
        fresh = []
        drawn.clear()
      }

      const intervalId = setInterval(() => {
        const graph = useGraphStore.getState()
        if (graph.nodes !== nodes || graph.edges !== edges) {
          ({ nodes, edges } = graph)
          sim.setGraph(nodes, edges)
        }
        if (graph.nodes.length === 0) return get().stopSimulation()
        if (!sim.advanceTo(sim.now + TICK_MS * get().simSpeed, MAX_EVENTS_PER_TICK)) {
          get().stopSimulation()
          set({ tooMuch: true })
          return
        }
        publish()
      }, TICK_MS)

      set({ ...EMPTY_RUN, status: 'running', tickIntervalRef: intervalId, tooMuch: false })
      publish()
    },

    stopSimulation: () => {
      const { tickIntervalRef } = get()
      if (tickIntervalRef !== null) {
        clearInterval(tickIntervalRef)
      }
      set({ status: 'idle', tickIntervalRef: null, ...EMPTY_RUN })
    },

    startInspect: () => {
      const { nodes, edges, validationErrors } = useGraphStore.getState()
      const hasErrors = validationErrors.some(e => e.type === 'error')
      if (hasErrors) return

      const clients = nodes.filter((n: AppNode) => n.data.nodeType === 'client')
      if (clients.length === 0) return

      const client = clients[0]
      try {
        const trace = buildTrace(nodes, edges, client.id)
        set({
          status: 'inspecting',
          inspectTrace: trace,
          inspectStepIndex: 0,
          packets: [],
        })
      } catch (err) {
        console.error('Inspect trace failed:', err)
      }
    },

    exitInspect: () => {
      set({ status: 'idle', inspectTrace: null, inspectStepIndex: 0 })
    },

    nextStep: () => {
      const { inspectTrace, inspectStepIndex } = get()
      if (!inspectTrace) return
      const next = Math.min(inspectStepIndex + 1, inspectTrace.length - 1)
      set({ inspectStepIndex: next })
    },

    prevStep: () => {
      const { inspectStepIndex } = get()
      set({ inspectStepIndex: Math.max(inspectStepIndex - 1, 0) })
    },

    setSimSpeed: (speed) => set({ simSpeed: speed }),
  }))
)

// Cleanup on hot-reload in dev
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    const { tickIntervalRef } = useSimulationStore.getState()
    if (tickIntervalRef !== null) clearInterval(tickIntervalRef)
  })
}

// Helper: get outgoing edge target node IDs for a given node
export function getOutgoingTargets(nodeId: string, edges: AppEdge[]): string[] {
  return edges.filter(e => e.source === nodeId).map(e => e.target)
}
