import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  ReactFlow,
  Controls,
  useReactFlow,
  useStore,
  type NodeTypes,
  type Connection,
  type FitViewOptions,
  type Node,
} from '@xyflow/react'

import '@xyflow/react/dist/style.css'
import './canvas.css'

import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'

import { SystemNode } from '../nodes/SystemNode'
import { PacketOverlay } from '../ui/PacketOverlay'
import { SimObserver } from '../ui/SimObserver'
import { LiveFloor } from '../drill/LiveFloor'
import { TileWall } from '../system/TileWall'
import { CanvasKey } from './CanvasKey'
import { styleEdges } from './edgeStyles'

import type { NodeType, AppNode } from '../../types'

// Registered once, outside of rendering
const NODE_TYPES: NodeTypes = {
  client: SystemNode, gateway: SystemNode, 'load-balancer': SystemNode, service: SystemNode, cache: SystemNode, database: SystemNode,
}

const FRAME: FitViewOptions = { padding: 0.07, maxZoom: 1.3 }
const FRAME_ABOVE_FLOOR: FitViewOptions = { padding: { left: '32px', right: '60px', top: '52px', bottom: '22%' }, maxZoom: 1.3 }

// The tiles move and zoom together with the system that is mounted on them
function CanvasWall() {
  const [x, y, zoom] = useStore(s => s.transform)
  return <TileWall x={x} y={y} zoom={zoom} />
}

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

  const metrics = useSimulationStore(s => s.metrics)
  const edgeTraffic = useSimulationStore(s => s.edgeTraffic)

  // Frame the graph again when a different one is loaded, or when the canvas becomes much larger or
  // smaller. Small changes, such as the metrics bar appearing, leave the user's own view alone.
  const graphKey = nodes.length === 0 ? 'empty' : nodes[0].id
  const frameRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const refit = () => void fitView(locked ? FRAME_ABOVE_FLOOR : FRAME)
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
  }, [graphKey, fitView, locked])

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

  const styledEdges = useMemo(
    () => styleEdges(edges, nodes, metrics, edgeTraffic, highlightedEdgeId),
    [edges, nodes, metrics, edgeTraffic, highlightedEdgeId],
  )

  return (
    <div
      ref={frameRef}
      className={`relative w-full h-full overflow-hidden bg-panel ${locked ? 'is-locked' : ''}`}
      onDrop={locked ? undefined : handleDrop}
      onDragOver={locked ? undefined : handleDragOver}
    >
      <CanvasWall />
      {locked && <LiveFloor />}
      <ReactFlow
        nodes={nodes as AppNode[]}
        edges={styledEdges}
        nodeTypes={NODE_TYPES}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={handleConnect}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        fitView
        fitViewOptions={locked ? FRAME_ABOVE_FLOOR : FRAME}
        onNodeDragStart={checkpoint}
        deleteKeyCode={locked ? null : ['Delete', 'Backspace']}
        nodesConnectable={!locked}
        edgesFocusable={!locked}
        multiSelectionKeyCode="Shift"
        selectionKeyCode="Shift"
        minZoom={0.15}
        maxZoom={2.5}
        proOptions={{ hideAttribution: true }}
        style={{ background: 'transparent' }}
      >
        <Controls showInteractive={false} position={locked ? 'top-right' : 'bottom-right'} />
      </ReactFlow>

      {/* Packet animation canvas overlay */}
      <PacketOverlay />

      {locked ? <CanvasKey /> : <SimObserver />}
    </div>
  )
}
