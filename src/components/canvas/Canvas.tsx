import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  useReactFlow,
  type NodeTypes,
  type EdgeTypes,
  type Connection,
  type Node,
} from '@xyflow/react'

import '@xyflow/react/dist/style.css'
import './canvas.css'

import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'

import { ClientNode } from '../nodes/ClientNode'
import { GatewayNode } from '../nodes/GatewayNode'
import { LoadBalancerNode } from '../nodes/LoadBalancerNode'
import { ServiceNode } from '../nodes/ServiceNode'
import { CacheNode } from '../nodes/CacheNode'
import { DatabaseNode } from '../nodes/DatabaseNode'

import { PacketOverlay } from '../ui/PacketOverlay'
import { SimObserver } from '../ui/SimObserver'
import { CanvasKey } from './CanvasKey'

import type { NodeType, AppNode, AppEdge } from '../../types'

// Node types registered once outside render (useMemo handles referential stability inside)
const NODE_TYPE_MAP = {
  client: ClientNode,
  gateway: GatewayNode,
  'load-balancer': LoadBalancerNode,
  service: ServiceNode,
  cache: CacheNode,
  database: DatabaseNode,
} as const

// Inside a drill the system is fixed: nodes can be moved and read, but not added, removed or connected
export function Canvas({ locked }: { locked: boolean }) {
  const { screenToFlowPosition, fitView } = useReactFlow()

  const nodes = useGraphStore(s => s.nodes)
  const edges = useGraphStore(s => s.edges)
  const onNodesChange = useGraphStore(s => s.onNodesChange)
  const onEdgesChange = useGraphStore(s => s.onEdgesChange)
  const onConnect = useGraphStore(s => s.onConnect)
  const setSelectedNode = useGraphStore(s => s.setSelectedNode)
  const addNode = useGraphStore(s => s.addNode)
  const checkpoint = useGraphStore(s => s.checkpoint)

  const simStatus = useSimulationStore(s => s.status)
  const inspectTrace = useSimulationStore(s => s.inspectTrace)
  const inspectStepIndex = useSimulationStore(s => s.inspectStepIndex)

  const nodeTypes = useMemo<NodeTypes>(() => NODE_TYPE_MAP, [])
  const edgeTypes = useMemo<EdgeTypes>(() => ({}), [])

  // Frame the graph again when a different one is loaded, or when the canvas becomes much larger or
  // smaller. Small changes, such as the metrics bar appearing, leave the user's own view alone.
  const graphKey = nodes.length === 0 ? 'empty' : nodes[0].id
  const frameRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const refit = () => void fitView({ padding: 0.15, maxZoom: 1.3 })
    const timer = setTimeout(refit, 50)
    let size: DOMRectReadOnly | null = null
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.contentRect
      if (size && Math.abs(next.width - size.width) < 100 && Math.abs(next.height - size.height) < 100) return
      size = next
      refit()
    })
    if (frameRef.current) observer.observe(frameRef.current)
    return () => { clearTimeout(timer); observer.disconnect() }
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
      ref={frameRef}
      className="relative w-full h-full overflow-hidden"
      onDrop={locked ? undefined : handleDrop}
      onDragOver={locked ? undefined : handleDragOver}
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
        fitViewOptions={{ padding: 0.15, maxZoom: 1.3 }}
        onNodeDragStart={checkpoint}
        deleteKeyCode={locked ? null : ['Delete', 'Backspace']}
        nodesConnectable={!locked}
        edgesFocusable={!locked}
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
        <Controls showInteractive={false} position="bottom-right" className={locked ? 'max-md:!hidden' : ''} />
      </ReactFlow>

      {/* Packet animation canvas overlay */}
      <PacketOverlay />

      {locked ? <CanvasKey /> : <SimObserver />}
    </div>
  )
}
