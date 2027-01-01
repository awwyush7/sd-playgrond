import { useEffect, useRef } from 'react'
import { useStore } from '@xyflow/react'
import { useSimulationStore } from '../../stores/simulationStore'
import type { AnimatedPacket } from '../../types'


const FAILURE_FADE_MS = 600
const FALL_PX = 34

type Point = { x: number; y: number }

export function PacketOverlay() {
  const zoomRef = useRef(1)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animFrameRef = useRef<number>(0)
  const packetsRef = useRef<AnimatedPacket[]>([])

  const packets = useSimulationStore(s => s.packets)

  // Dots shrink with the graph, so a zoomed-out phone view stays readable
  const zoom = useStore(s => s.transform[2])
  useEffect(() => { zoomRef.current = zoom }, [zoom])

  useEffect(() => {
    packetsRef.current = packets
  }, [packets])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    function resizeCanvas() {
      if (!canvas) return
      const parent = canvas.parentElement
      if (!parent) return
      const dpr = window.devicePixelRatio
      canvas.width = parent.clientWidth * dpr
      canvas.height = parent.clientHeight * dpr
      canvas.style.width = `${parent.clientWidth}px`
      canvas.style.height = `${parent.clientHeight}px`
    }

    resizeCanvas()
    const ro = new ResizeObserver(resizeCanvas)
    if (canvas.parentElement) ro.observe(canvas.parentElement)

    // Read on every frame, so the dots follow when the user switches between light and dark
    let plate = ''
    let colors: Record<AnimatedPacket['kind'], string> = { request: '', retry: '', failure: '' }
    function readColors() {
      const style = getComputedStyle(document.documentElement)
      const color = (name: string) => style.getPropertyValue(name).trim()
      plate = color('--plate')
      colors = { request: color('--ok'), retry: color('--warn'), failure: color('--fail') }
    }

    function getEdgePoint(edgeId: string, t: number): Point | null {
      const pathEl = canvas?.parentElement?.querySelector<SVGPathElement>(
        `.react-flow__edge[data-id="${edgeId}"] .react-flow__edge-path`
      )
      if (!pathEl) return null
      try {
        const len = pathEl.getTotalLength()
        if (len === 0) return null
        const svgPt = pathEl.getPointAtLength(len * Math.max(0, Math.min(1, t)))
        const ctm = pathEl.getScreenCTM()
        if (!ctm) return null
        const screenPt = svgPt.matrixTransform(ctm)
        const cr = canvas!.getBoundingClientRect()
        const dpr = window.devicePixelRatio
        return { x: (screenPt.x - cr.left) * dpr, y: (screenPt.y - cr.top) * dpr }
      } catch { return null }
    }

    // Where a failed request drops off the node
    function getNodeBottom(nodeId: string): Point | null {
      const el = canvas?.parentElement?.querySelector<HTMLElement>(
        `.react-flow__node[data-id="${nodeId}"]`
      )
      if (!el) return null
      const rect = el.getBoundingClientRect()
      const cr = canvas!.getBoundingClientRect()
      const dpr = window.devicePixelRatio
      return {
        x: (rect.left + rect.width / 2 - cr.left) * dpr,
        y: (rect.bottom - cr.top) * dpr,
      }
    }

    function drawDot(ctx: CanvasRenderingContext2D, pos: Point, color: string, alpha: number) {
      const dpr = window.devicePixelRatio
      const r = 5 * dpr * Math.min(1, Math.max(0.5, zoomRef.current))
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.fillStyle = color
      ctx.strokeStyle = plate
      ctx.lineWidth = 1.5 * dpr
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }

    function draw() {
      if (!canvas || !ctx) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      readColors()

      const now = Date.now()

      for (const packet of packetsRef.current) {
        const elapsed = now - packet.startedAt
        if (packet.kind === 'failure') {
          const alpha = 1 - elapsed / FAILURE_FADE_MS
          const pos = alpha > 0 && alpha <= 1 ? getNodeBottom(packet.nodeId) : null
          if (pos) pos.y += (1 - alpha) * FALL_PX * window.devicePixelRatio * zoomRef.current
          if (pos) drawDot(ctx, pos, colors.failure, alpha)
          continue
        }
        const progress = elapsed / packet.transitMs
        const pos = packet.edgeId && progress <= 1 ? getEdgePoint(packet.edgeId, progress) : null
        if (pos) drawDot(ctx, pos, colors[packet.kind], 1)
      }

      animFrameRef.current = requestAnimationFrame(draw)
    }

    animFrameRef.current = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(animFrameRef.current)
      ro.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-10"
    />
  )
}
