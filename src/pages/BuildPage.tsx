import { useEffect, useState } from 'react'
import { ReactFlowProvider, useReactFlow } from '@xyflow/react'
import { Canvas } from '../components/canvas/Canvas'
import { SiteHeader } from '../components/layout/SiteHeader'
import { ConfigPanel } from '../components/ui/ConfigPanel'
import { InspectPanel } from '../components/ui/InspectPanel'
import { MetricsBar } from '../components/ui/MetricsBar'
import { Palette } from '../components/ui/Palette'
import { Toolbar } from '../components/ui/Toolbar'
import { useGraphStore } from '../stores/graphStore'
import { useRouteStore } from '../stores/routeStore'
import { readDraft, useSavedStore, writeDraft } from '../stores/savedStore'
import { useSimulationStore } from '../stores/simulationStore'
import type { AppNode, NodeType } from '../types'
import { loadTemplate } from '../utils/templates'
import { serializeGraph } from '../utils/urlShare'

const AUTOSAVE_MS = 400
const EARLIER_CANVAS = 'Canvas before the shared link'

const sameNodes = (a: AppNode[], b: AppNode[]) => a.length === b.length && a.every((n, i) => n.id === b[i].id)

// Puts the right system on the canvas: the user's own draft, and on top of it whatever the link asks for
function openFromRoute(): string | null {
  const graph = useGraphStore.getState()
  const { route, replace } = useRouteStore.getState()
  if (route.page !== 'build') return null
  if (graph.nodes.length === 0) {
    const draft = readDraft()
    if (draft) graph.loadFromURL(draft)
  }
  if (!graph.recording) graph.setRecording(true)  // from here on, so that undo never goes back past the draft

  let problem: string | null = null
  if (route.template) loadTemplate(route.template)
  if (route.graph) {
    const { nodes, edges } = useGraphStore.getState()
    if (!graph.loadFromURL(route.graph)) problem = 'This link is damaged or incomplete, so the system in it could not be opened. Ask for the link again.'
    else if (nodes.length > 0 && !sameNodes(nodes, useGraphStore.getState().nodes)) useSavedStore.getState().save(EARLIER_CANVAS, serializeGraph(nodes, edges))
  }
  // Edits are kept in the draft, so reloading must bring back the draft and not the original link
  if (route.template || route.graph) replace({ page: 'build' })
  return problem
}

function autosave() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const save = () => {
    clearTimeout(timer)
    timer = undefined
    const { nodes, edges } = useGraphStore.getState()
    writeDraft(nodes.length > 0 ? serializeGraph(nodes, edges) : null)
  }
  const stop = useGraphStore.subscribe((now, before) => {
    if (now.nodes === before.nodes && now.edges === before.edges) return
    clearTimeout(timer)
    timer = setTimeout(save, AUTOSAVE_MS)
  })
  const saveNow = () => { if (timer !== undefined) save() }
  window.addEventListener('pagehide', saveNow)
  return () => {
    stop()
    saveNow()
    window.removeEventListener('pagehide', saveNow)
  }
}

function undoKeys(e: KeyboardEvent) {
  const target = e.target as HTMLElement
  if (!(e.metaKey || e.ctrlKey) || e.altKey || target.closest('input, textarea, select')) return
  const key = e.key.toLowerCase()
  if (key !== 'z' && key !== 'y') return
  e.preventDefault()
  const { undo, redo } = useGraphStore.getState()
  if (key === 'y' || e.shiftKey) redo()
  else undo()
}

export default function BuildPage() {
  return <ReactFlowProvider><Builder /></ReactFlowProvider>
}

function Builder() {
  const { screenToFlowPosition, fitView } = useReactFlow()
  const [problem, setProblem] = useState<string | null>(null)
  const empty = useGraphStore(s => s.nodes.length === 0)
  const selected = useGraphStore(s => s.selectedNodeId)
  const setSelected = useGraphStore(s => s.setSelectedNode)
  const status = useSimulationStore(s => s.status)
  const route = useRouteStore(s => s.route)

  useEffect(() => {
    const stopSaving = autosave()
    window.addEventListener('keydown', undoKeys)
    return () => {
      window.removeEventListener('keydown', undoKeys)
      stopSaving()
      useSimulationStore.getState().stopSimulation()
      useGraphStore.getState().setRecording(false)
    }
  }, [])

  // Runs after the effect above, so that what it opens is autosaved too. It also runs when a link to
  // another template is followed while the builder is open.
  useEffect(() => {
    const message = openFromRoute()
    if (message) setTimeout(() => setProblem(message), 0)
  }, [route])

  // The first node goes to the middle. Later ones go to the right of the last one, the way traffic flows.
  function addToCanvas(type: NodeType) {
    const box = document.querySelector('.react-flow')?.getBoundingClientRect()
    if (!box) return
    const { nodes, addNode } = useGraphStore.getState()
    const middle = screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 2 })
    const last = nodes.reduce<AppNode | null>((a, n) => (a && a.position.x >= n.position.x ? a : n), null)
    setSelected(addNode(type, last ? { x: last.position.x + 230, y: last.position.y } : { x: middle.x - 80, y: middle.y - 40 }))
    setTimeout(() => void fitView({ padding: 0.15, maxZoom: 1.3 }), 50)
  }

  return (
    <div className="flex flex-col h-dvh overflow-hidden">
      <SiteHeader />
      <Toolbar onAdd={addToCanvas} />
      <div className="flex flex-1 min-h-0">
        <aside className="hidden md:flex w-[248px] flex-shrink-0 border-r border-white/10 flex-col overflow-hidden">
          <Palette onAdd={addToCanvas} />
          <div className="flex-1 border-t border-white/10 overflow-hidden"><ConfigPanel /></div>
        </aside>

        <div className="flex flex-col flex-1 min-w-0">
          <div className="flex-1 relative overflow-hidden">
            <Canvas locked={false} />
            {problem && (
              <div role="alert" className="absolute top-4 left-1/2 -translate-x-1/2 z-20 w-[min(460px,calc(100%-32px))] flex gap-4 rounded-md border border-orange-400/40 bg-[#17181c] px-4 py-3 text-[14px] text-orange-200">
                <p>{problem}</p>
                <button onClick={() => setProblem(null)} className="text-white/70 hover:text-white self-start">Close</button>
              </div>
            )}
            {empty && !problem && (
              <div className="absolute inset-0 grid place-items-center pointer-events-none px-6">
                <p className="max-w-[340px] text-center text-[15px] leading-relaxed text-white/60">
                  Add a client and a service, and connect them by dragging from one dot to the other. Or open an example from Templates.
                </p>
              </div>
            )}
          </div>

          {selected && (
            <div className="md:hidden max-h-[45dvh] flex flex-col border-t border-white/15 bg-[#121317]">
              <button onClick={() => setSelected(null)} className="self-end px-4 pt-2 text-[14px] text-white/70">Done</button>
              <div className="overflow-y-auto"><ConfigPanel /></div>
            </div>
          )}
          {status === 'inspecting' ? <InspectPanel /> : status === 'running' && <MetricsBar />}
        </div>
      </div>
    </div>
  )
}
