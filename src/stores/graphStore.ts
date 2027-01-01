import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import {
  applyNodeChanges,
  applyEdgeChanges,
  type NodeChange,
  type EdgeChange,
  type Connection,
  type XYPosition,
} from '@xyflow/react'
import { nanoid } from 'nanoid'
import type {
  AppNode,
  AppEdge,
  AppEdgeData,
  NodeType,
  NodeConfig,
  NodeStatus,
  ValidationError,
  GatewayConfig,
} from '../types'
import { validateGraph } from '../simulation/validator'
import { serializeGraph, deserializeGraph } from '../utils/urlShare'

// Stable empty array — used as default when a node has no errors
// (avoids new [] on every selector call, which would cause infinite re-renders)
export const EMPTY_ERRORS: ValidationError[] = Object.freeze([] as ValidationError[]) as ValidationError[]

function buildErrorMap(errors: ValidationError[]): Map<string, ValidationError[]> {
  const map = new Map<string, ValidationError[]>()
  for (const error of errors) {
    const key = error.nodeId ?? '__global__'
    const existing = map.get(key)
    if (existing) existing.push(error)
    else map.set(key, [error])
  }
  return map
}

function runValidation(nodes: AppNode[], edges: AppEdge[]) {
  const validationErrors = validateGraph(nodes, edges)
  const validationErrorsByNodeId = buildErrorMap(validationErrors)
  return { validationErrors, validationErrorsByNodeId }
}

function defaultConfig(nodeType: NodeType): NodeConfig {
  switch (nodeType) {
    case 'client':
      return { nodeType: 'client', routes: [{ id: nanoid(6), method: 'GET', path: '/api', rps: 5 }] }
    case 'gateway':
      return { nodeType: 'gateway', rules: [] }
    case 'load-balancer':
      return { nodeType: 'load-balancer', algorithm: 'round-robin' }
    case 'service':
      return { nodeType: 'service', latencyMs: 50, errorRate: 0 }
    case 'cache':
      return { nodeType: 'cache', hitRate: 70, hitLatencyMs: 5, missLatencyMs: 15 }
    case 'database':
      return { nodeType: 'database', queryLatencyMs: 20, connectionPoolSize: 10, maxThroughput: 100 }
  }
}

function defaultLabel(nodeType: NodeType, existingCount: number): string {
  const labels: Record<NodeType, string> = {
    client: 'Client',
    gateway: 'API Gateway',
    'load-balancer': 'Load Balancer',
    service: 'Service',
    cache: 'Cache',
    database: 'Database',
  }
  return existingCount === 0 ? labels[nodeType] : `${labels[nodeType]} ${existingCount + 1}`
}

interface GraphState {
  nodes: AppNode[]
  edges: AppEdge[]
  selectedNodeId: string | null
  validationErrors: ValidationError[]
  validationErrorsByNodeId: Map<string, ValidationError[]>
  // Undo history. Only kept while the builder is open, so drills never end up in it.
  recording: boolean
  past: Snapshot[]
  future: Snapshot[]
}

const HISTORY_LIMIT = 100

interface Snapshot { nodes: AppNode[]; edges: AppEdge[] }

interface GraphActions {
  addNode: (nodeType: NodeType, position: XYPosition) => string
  removeNode: (id: string) => void
  updateNodeConfig: (id: string, config: NodeConfig) => void
  setEdgeDelay: (id: string, delayMs: number) => void
  updateEdgeData: (id: string, data: AppEdgeData) => void
  updateNodeStatus: (id: string, status: NodeStatus) => void
  updateNodeLabel: (id: string, label: string) => void
  setSelectedNode: (id: string | null) => void
  onNodesChange: (changes: NodeChange<AppNode>[]) => void
  onEdgesChange: (changes: EdgeChange<AppEdge>[]) => void
  onConnect: (connection: Connection) => void
  serializeToURL: () => string
  loadFromURL: (param: string) => boolean  // false when the data is damaged
  resetGraph: () => void
  setGraph: (nodes: AppNode[], edges: AppEdge[]) => void
  checkpoint: () => void   // remembers the graph as it is now, as one undo step
  undo: () => void
  redo: () => void
  setRecording: (recording: boolean) => void
}

export type GraphStore = GraphState & GraphActions

// One action can change the store many times, such as a template that adds seven nodes. Everything
// that happens before the next turn of the event loop becomes a single undo step.
let stepOpen = false

export const useGraphStore = create<GraphStore>()(
  subscribeWithSelector((set, get) => ({
    nodes: [],
    edges: [],
    selectedNodeId: null,
    validationErrors: [],
    validationErrorsByNodeId: new Map(),
    recording: false,
    past: [],
    future: [],

    checkpoint: () => {
      const { recording, past, nodes, edges } = get()
      if (!recording || stepOpen) return
      stepOpen = true
      setTimeout(() => { stepOpen = false }, 0)
      set({ past: [...past.slice(1 - HISTORY_LIMIT), { nodes, edges }], future: [] })
    },

    undo: () => {
      const { past, future, nodes, edges } = get()
      const previous = past.at(-1)
      if (!previous) return
      set({
        ...previous, past: past.slice(0, -1), future: [...future, { nodes, edges }],
        selectedNodeId: null, ...runValidation(previous.nodes, previous.edges),
      })
    },

    redo: () => {
      const { past, future, nodes, edges } = get()
      const next = future.at(-1)
      if (!next) return
      set({
        ...next, past: [...past, { nodes, edges }], future: future.slice(0, -1),
        selectedNodeId: null, ...runValidation(next.nodes, next.edges),
      })
    },

    setRecording: recording => set({ recording, past: [], future: [] }),

    addNode: (nodeType, position) => {
      get().checkpoint()
      const id = nanoid(8)
      const existingCount = get().nodes.filter(n => n.data.nodeType === nodeType).length
      const newNode: AppNode = {
        id,
        type: nodeType,
        position,
        data: {
          nodeType,
          label: defaultLabel(nodeType, existingCount),
          config: defaultConfig(nodeType),
          status: 'idle',
        },
      }
      set(state => {
        const nodes = [...state.nodes, newNode]
        return { nodes, ...runValidation(nodes, state.edges) }
      })
      return id
    },

    removeNode: (id) => {
      get().checkpoint()
      set(state => {
        const nodes = state.nodes.filter(n => n.id !== id)
        const edges = state.edges.filter(e => e.source !== id && e.target !== id)
        const cleanedNodes = nodes.map(n => {
          if (n.data.nodeType !== 'gateway') return n
          const cfg = n.data.config as GatewayConfig
          const rules = cfg.rules.filter(r => r.targetNodeId !== id)
          if (rules.length === cfg.rules.length) return n
          return { ...n, data: { ...n.data, config: { ...cfg, rules } as NodeConfig } }
        })
        return {
          nodes: cleanedNodes,
          edges,
          selectedNodeId: null,
          ...runValidation(cleanedNodes, edges),
        }
      })
    },

    updateNodeConfig: (id, config) => {
      get().checkpoint()
      set(state => {
        const nodes = state.nodes.map(n =>
          n.id === id ? { ...n, data: { ...n.data, config } } : n
        )
        return { nodes, ...runValidation(nodes, state.edges) }
      })
    },

    setEdgeDelay: (id, delayMs) => {
      get().checkpoint()
      set(state => {
        const edges = state.edges.map(e => {
          if (e.id !== id) return e
          const data = { ...e.data }
          if (delayMs > 0) data.delayMs = delayMs
          else delete data.delayMs
          return { ...e, data }
        })
        return { edges }
      })
    },

    updateEdgeData: (id, data) => {
      get().checkpoint()
      set(state => ({ edges: state.edges.map(e => (e.id === id ? { ...e, data } : e)) }))
    },

    updateNodeStatus: (id, status) => {
      set(state => ({
        nodes: state.nodes.map(n =>
          n.id === id ? { ...n, data: { ...n.data, status } } : n
        ),
      }))
    },

    updateNodeLabel: (id, label) => {
      if (get().nodes.find(n => n.id === id)?.data.label === label) return
      get().checkpoint()
      set(state => ({
        nodes: state.nodes.map(n =>
          n.id === id ? { ...n, data: { ...n.data, label } } : n
        ),
      }))
    },

    setSelectedNode: (id) => set({ selectedNodeId: id }),

    onNodesChange: (changes) => {
      if (changes.some(c => c.type === 'remove')) get().checkpoint()
      set(state => {
        const nodes = applyNodeChanges(changes, state.nodes)
        return { nodes, ...runValidation(nodes, state.edges) }
      })
    },

    onEdgesChange: (changes) => {
      if (changes.some(c => c.type === 'remove')) get().checkpoint()
      set(state => {
        const edges = applyEdgeChanges(changes, state.edges)
        const nodes = state.nodes.map(n => {
          if (n.data.nodeType !== 'gateway') return n
          const cfg = n.data.config as GatewayConfig
          const connectedTargets = new Set(edges.filter(e => e.source === n.id).map(e => e.target))
          const rules = cfg.rules.filter(r => connectedTargets.has(r.targetNodeId))
          if (rules.length === cfg.rules.length) return n
          return { ...n, data: { ...n.data, config: { ...cfg, rules } as NodeConfig } }
        })
        return { nodes, edges, ...runValidation(nodes, edges) }
      })
    },

    onConnect: (connection) => {
      get().checkpoint()
      set(state => {
        const duplicate = state.edges.some(
          e => e.source === connection.source && e.target === connection.target
        )
        if (duplicate) return state
        const edge: AppEdge = {
          id: nanoid(8),
          source: connection.source,
          target: connection.target,
          sourceHandle: connection.sourceHandle ?? undefined,
          targetHandle: connection.targetHandle ?? undefined,
          type: 'default',
        }
        const edges = [...state.edges, edge]

        // Auto-add a catch-all routing rule when a gateway gets its first outgoing edge
        let nodes = state.nodes
        const sourceNode = nodes.find(n => n.id === connection.source)
        if (sourceNode?.data.nodeType === 'gateway') {
          const cfg = sourceNode.data.config as GatewayConfig
          const hasNoRulesForTarget = !cfg.rules.some(r => r.targetNodeId === connection.target)
          if (cfg.rules.length === 0 && hasNoRulesForTarget) {
            const newRule = { id: nanoid(6), method: 'GET' as const, pathPrefix: '/api', targetNodeId: connection.target }
            const updatedCfg: GatewayConfig = { ...cfg, rules: [newRule] }
            nodes = nodes.map(n =>
              n.id === connection.source
                ? { ...n, data: { ...n.data, config: updatedCfg as NodeConfig } }
                : n
            )
          }
        }

        return { nodes, edges, ...runValidation(nodes, edges) }
      })
    },

    serializeToURL: () => {
      const { nodes, edges } = get()
      return serializeGraph(nodes, edges)
    },

    loadFromURL: (param) => {
      try {
        const { nodes, edges } = deserializeGraph(param)
        get().checkpoint()
        set({ nodes, edges, selectedNodeId: null, ...runValidation(nodes, edges) })
        return true
      } catch {
        return false
      }
    },

    setGraph: (nodes, edges) => {
      get().checkpoint()
      set({ nodes, edges, selectedNodeId: null, ...runValidation(nodes, edges) })
    },

    resetGraph: () => {
      get().checkpoint()
      set({
        nodes: [],
        edges: [],
        validationErrors: [],
        validationErrorsByNodeId: new Map(),
        selectedNodeId: null,
      })
    },
  }))
)
