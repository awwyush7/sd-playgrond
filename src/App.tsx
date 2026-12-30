import { useCallback, useMemo, useEffect } from 'react'
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  useReactFlow,
  ReactFlowProvider,
  type NodeTypes,
  type EdgeTypes,
  type Connection,
  type Node,
} from '@xyflow/react'

import { useGraphStore } from './stores/graphStore'
import { useSimulationStore } from './stores/simulationStore'

import { ClientNode } from './components/nodes/ClientNode'
import { GatewayNode } from './components/nodes/GatewayNode'
import { LoadBalancerNode } from './components/nodes/LoadBalancerNode'
import { ServiceNode } from './components/nodes/ServiceNode'
import { CacheNode } from './components/nodes/CacheNode'
import { DatabaseNode } from './components/nodes/DatabaseNode'

import { Toolbar } from './components/ui/Toolbar'
import { Palette } from './components/ui/Palette'
import { ConfigPanel } from './components/ui/ConfigPanel'
import { MetricsBar } from './components/ui/MetricsBar'
import { InspectPanel } from './components/ui/InspectPanel'
import { PacketOverlay } from './components/ui/PacketOverlay'
import { SimObserver } from './components/ui/SimObserver'

import { Home } from './components/ui/Home'
import { DrillPanel } from './components/drill/DrillPanel'
import { useDrillStore } from './stores/drillStore'
import { findDrill } from './drills'
import type { NodeType, AppNode, AppEdge } from './types'

// Node types registered once outside render (useMemo handles referential stability inside)
const NODE_TYPE_MAP = {
  client: ClientNode,
  gateway: GatewayNode,
  'load-balancer': LoadBalancerNode,
  service: ServiceNode,
  cache: CacheNode,
  database: DatabaseNode,
} as const

function Canvas() {
  const { screenToFlowPosition, fitView } = useReactFlow()
  const drill = useDrillStore(s => s.drill)

  const nodes = useGraphStore(s => s.nodes)
  const edges = useGraphStore(s => s.edges)
  const onNodesChange = useGraphStore(s => s.onNodesChange)
  const onEdgesChange = useGraphStore(s => s.onEdgesChange)
  const onConnect = useGraphStore(s => s.onConnect)
  const setSelectedNode = useGraphStore(s => s.setSelectedNode)
  const addNode = useGraphStore(s => s.addNode)

  const simStatus = useSimulationStore(s => s.status)
  const inspectTrace = useSimulationStore(s => s.inspectTrace)
  const inspectStepIndex = useSimulationStore(s => s.inspectStepIndex)

  const nodeTypes = useMemo<NodeTypes>(() => NODE_TYPE_MAP, [])
  const edgeTypes = useMemo<EdgeTypes>(() => ({}), [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const graph = params.get('g')
    const linked = findDrill(params.get('drill'))
    if (graph) useGraphStore.getState().loadFromURL(graph)
    else if (linked && !useDrillStore.getState().drill) useDrillStore.getState().open(linked)
  }, [])

  // Frame the graph again whenever a different one is loaded or the canvas changes size
  const graphKey = drill?.id ?? (nodes.length === 0 ? 'empty' : 'own')
  useEffect(() => {
    const refit = () => { void fitView({ padding: 0.15 }) }
    const timer = setTimeout(refit, 50)
    window.addEventListener('resize', refit)
    return () => { clearTimeout(timer); window.removeEventListener('resize', refit) }
  }, [graphKey, fitView])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const nodeType = e.dataTransfer.getData('application/sd-playground-nodetype') as NodeType
      if (!nodeType) return
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY })
      addNode(nodeType, position)
    },
    [screenToFlowPosition, addNode]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }, [])

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      setSelectedNode(node.id)
    },
    [setSelectedNode]
  )

  const handlePaneClick = useCallback(() => {
    setSelectedNode(null)
  }, [setSelectedNode])

  const handleConnect = useCallback(
    (connection: Connection) => {
      onConnect(connection)
    },
    [onConnect]
  )

  // Compute which edge is highlighted during inspect
  const highlightedEdgeId = useMemo(() => {
    if (simStatus !== 'inspecting' || !inspectTrace) return null
    return inspectTrace[inspectStepIndex]?.edgeId ?? null
  }, [simStatus, inspectTrace, inspectStepIndex])

  // Inject highlight class on edge
  const styledEdges: AppEdge[] = useMemo(() =>
    edges.map(e => ({
      ...e,
      className: e.id === highlightedEdgeId ? 'react-flow__edge--highlighted' : '',
    })),
    [edges, highlightedEdgeId]
  )

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <ReactFlow
        nodes={nodes as AppNode[]}
        edges={styledEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={handleConnect}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        fitView
        fitViewOptions={{ padding: 0.25 }}
        deleteKeyCode={drill ? null : 'Delete'}
        nodesConnectable={!drill}
        edgesFocusable={!drill}
        multiSelectionKeyCode="Shift"
        selectionKeyCode="Shift"
        minZoom={0.15}
        maxZoom={2.5}
        defaultEdgeOptions={{
          type: 'default',
          style: { stroke: 'rgba(255,255,255,0.18)', strokeWidth: 1.5 },
          animated: false,
        }}
        proOptions={{ hideAttribution: true }}
        style={{ background: 'transparent' }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={28}
          size={1.2}
          color="rgba(255,255,255,0.1)"
        />
        <Controls showInteractive={false} position="bottom-right" className={drill ? 'max-md:!hidden' : ''} />
      </ReactFlow>

      {/* Packet animation canvas overlay */}
      <PacketOverlay />

      {/* Reactive simulation observations */}
      {!drill && <SimObserver />}

      {nodes.length === 0 && <Home />}
    </div>
  )
}

function App() {
  const simStatus = useSimulationStore(s => s.status)
  const drill = useDrillStore(s => s.drill)
  const isInspecting = simStatus === 'inspecting'
  const isRunning = simStatus === 'running'

  return (
    <div className="flex flex-col h-dvh bg-[#0e0f12] text-white overflow-hidden">
      {!drill && <Toolbar />}

      <div className={`flex flex-1 overflow-hidden ${drill ? 'flex-col md:flex-row' : ''}`}>
        {/* Left sidebar: palette + config panel */}
        {!drill && <aside className="hidden md:flex w-[220px] flex-shrink-0 border-r border-white/10 flex-col bg-[#0e0f12] overflow-hidden">
          <Palette />
          <div className="flex-1 border-t border-white/10 overflow-hidden">
            <ConfigPanel />
          </div>
        </aside>}

        {/* Main canvas area */}
        <div className={`flex flex-col overflow-hidden ${drill ? 'h-[34dvh] md:h-auto md:flex-1' : 'flex-1'}`}>
          <ReactFlowProvider>
            <div className="flex-1 relative overflow-hidden">
              <Canvas />
            </div>
          </ReactFlowProvider>

          {/* Bottom panel: metrics or inspect */}
          {isInspecting ? (
            <InspectPanel />
          ) : (isRunning && !drill && (
            <MetricsBar />
          ))}
        </div>

        {drill && <DrillPanel key={drill.id} drill={drill} />}
      </div>
    </div>
  )
}

export default App
