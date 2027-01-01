import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TEMPLATES } from '../../data/templateList'
import { useGraphStore } from '../../stores/graphStore'
import { NAME_LIMIT, useSavedStore, type SavedSystem } from '../../stores/savedStore'
import { useSimulationStore } from '../../stores/simulationStore'
import type { NodeType } from '../../types'
import { cn } from '../../utils/cn'
import { loadTemplate } from '../../utils/templates'
import { PALETTE_ITEMS } from './paletteItems'
import { stepHistory } from './stepHistory'

const SPEEDS = [0.5, 1, 3]

export function Toolbar({ onAdd }: { onAdd: (type: NodeType) => void }) {
  const status = useSimulationStore(s => s.status)
  const { startSimulation, stopSimulation, startInspect, exitInspect, setSimSpeed } = useSimulationStore.getState()
  const speed = useSimulationStore(s => s.simSpeed)

  const errors = useGraphStore(s => s.validationErrors).filter(e => e.type === 'error')
  const empty = useGraphStore(s => s.nodes.length === 0)
  const canUndo = useGraphStore(s => s.past.length > 0)
  const canRedo = useGraphStore(s => s.future.length > 0)
  const { resetGraph } = useGraphStore.getState()

  const running = status === 'running'
  const inspecting = status === 'inspecting'
  const canRun = !empty && errors.length === 0

  function replaceCanvas(change: () => void) {
    if (status !== 'idle') stopSimulation()
    change()
  }

  return (
    <div role="toolbar" aria-label="Builder" className="flex items-center gap-1 h-12 px-3 border-b border-white/10 flex-shrink-0 max-md:overflow-x-auto">
      <Tool onClick={running ? stopSimulation : () => startSimulation()} disabled={!running && !canRun} look="primary">
        {running ? 'Stop' : 'Run'}
      </Tool>
      <Tool onClick={inspecting ? exitInspect : startInspect} disabled={!inspecting && (!canRun || running)} pressed={inspecting} title="Follow one request step by step">
        {inspecting ? 'Stop inspecting' : 'Inspect'}
      </Tool>
      {running && (
        <div role="group" aria-label="Speed" className="flex items-center ml-1">
          {SPEEDS.map(s => <Tool key={s} onClick={() => setSimSpeed(s)} pressed={speed === s} title={`${s} seconds of traffic per second`}>{s}×</Tool>)}
        </div>
      )}
      {!running && !empty && errors.length > 0 && (
        <p className="text-[13px] text-orange-200 ml-2 truncate max-w-[420px] max-md:hidden" title={errors.map(e => e.message).join('\n')}>
          Cannot run yet: {errors[0].message}{errors.length > 1 && ` (and ${errors.length - 1} more)`}
        </p>
      )}

      <div className="ml-auto flex items-center gap-1">
        <div className="md:hidden">
          <Menu label="Add">{close => PALETTE_ITEMS.map(item => (
            <MenuItem key={item.type} title={item.label} detail={item.description} onClick={() => { onAdd(item.type); close() }} />
          ))}</Menu>
        </div>
        <Menu label="Templates">{close => TEMPLATES.map(t => (
          <MenuItem key={t.id} title={t.name} detail={t.description} onClick={() => { replaceCanvas(() => loadTemplate(t.id)); close() }} />
        ))}</Menu>
        <Menu label="Saved">{close => <SavedMenu close={close} replaceCanvas={replaceCanvas} />}</Menu>
        <ShareButton disabled={empty} />
        <Divider />
        <Tool onClick={() => stepHistory('undo')} disabled={!canUndo}>Undo</Tool>
        <Tool onClick={() => stepHistory('redo')} disabled={!canRedo}>Redo</Tool>
        <Tool onClick={() => replaceCanvas(resetGraph)} disabled={empty}>Clear</Tool>
      </div>
    </div>
  )
}

function ShareButton({ disabled }: { disabled: boolean }) {
  const [copied, setCopied] = useState(false)
  async function share() {
    const url = `${window.location.origin}/?g=${useGraphStore.getState().serializeToURL()}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link:', url)
    }
  }
  return <Tool onClick={share} disabled={disabled} title="Copy a link that contains this system"><span aria-live="polite">{copied ? 'Link copied' : 'Share'}</span></Tool>
}

function SavedMenu({ close, replaceCanvas }: { close: () => void; replaceCanvas: (change: () => void) => void }) {
  const systems = useSavedStore(s => s.systems)
  const { save, remove } = useSavedStore.getState()
  const empty = useGraphStore(s => s.nodes.length === 0)
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const replaces = systems.some(s => s.name === name.trim())

  function open(system: SavedSystem) {
    let opened = false
    replaceCanvas(() => { opened = useGraphStore.getState().loadFromURL(system.data) })
    if (opened) close()
    else setProblem(`“${system.name}” is damaged and cannot be opened.`)
  }

  return (
    <>
      {!empty && (
        <form
          className="flex gap-2 p-3 border-b border-white/10"
          onSubmit={e => {
            e.preventDefault()
            if (save(name.trim(), useGraphStore.getState().serializeToURL())) { setName(''); setProblem(null) }
            else setProblem('This browser did not allow the system to be stored. Use Share to keep a link to it.')
          }}
        >
          <input
            aria-label="Name for this system" placeholder="Name this system" required pattern=".*\S.*" maxLength={NAME_LIMIT} value={name} onChange={e => setName(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-white/20 bg-[#0e0f12] px-2.5 py-1.5 text-[14px] text-white placeholder:text-white/40"
          />
          <button className="rounded-md bg-white text-black text-[14px] font-medium px-3 hover:bg-white/85">{replaces ? 'Replace' : 'Save'}</button>
        </form>
      )}
      {problem && <p role="alert" className="px-3 py-2 text-[13px] text-orange-200">{problem}</p>}
      {systems.length === 0 && <p className="px-3 py-4 text-[14px] text-white/55">Nothing saved yet. Your current canvas is kept in this browser by itself.</p>}
      {systems.map(system => (
        <div key={system.name} className="flex items-center hover:bg-white/[0.05]">
          <div className="flex-1 min-w-0">
            <MenuItem
              title={system.name} onClick={() => open(system)}
              detail={new Date(system.savedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            />
          </div>
          <button onClick={() => remove(system.name)} aria-label={`Delete ${system.name}`} className="px-3 py-2 text-[13px] text-white/50 hover:text-white">Delete</button>
        </div>
      ))}
    </>
  )
}

// ─── Small parts ─────────────────────────────────────────────────────────────

const Divider = () => <div className="w-px h-5 bg-white/10 mx-1.5 flex-shrink-0" />

interface ToolProps {
  onClick: () => void
  disabled?: boolean
  pressed?: boolean
  title?: string
  look?: 'plain' | 'primary'
  children: ReactNode
}

function Tool({ onClick, disabled, pressed, title, look = 'plain', children }: ToolProps) {
  return (
    <button
      onClick={onClick} disabled={disabled} title={title} aria-pressed={pressed}
      className={cn(
        'h-8 px-3 rounded-md text-[13px] font-medium whitespace-nowrap flex-shrink-0 disabled:opacity-35',
        look === 'primary' ? 'bg-white text-black enabled:hover:bg-white/85' : 'text-white/75 enabled:hover:text-white enabled:hover:bg-white/[0.07]',
        pressed && 'bg-white/10 text-white',
      )}
    >
      {children}
    </button>
  )
}

function Menu({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      ref.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div className="relative flex-shrink-0" ref={ref}>
      <button
        onClick={() => setOpen(!open)} aria-expanded={open}
        className={cn('h-8 px-3 rounded-md text-[13px] font-medium text-white/75 hover:text-white hover:bg-white/[0.07]', open && 'bg-white/10 text-white')}
      >
        {label}
      </button>
      {/* On a phone the toolbar scrolls sideways, which would cut off a menu that is placed inside it */}
      {open && (
        <div className="z-50 max-h-[60dvh] overflow-y-auto rounded-md border border-white/15 bg-[#17181c] shadow-2xl py-1 max-md:fixed max-md:inset-x-3 max-md:top-[100px] md:absolute md:right-0 md:top-full md:mt-1.5 md:w-[320px]">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

function MenuItem({ title, detail, onClick }: { title: string; detail: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="block w-full text-left px-3 py-2 hover:bg-white/[0.05]">
      <span className="block text-[14px] text-white truncate">{title}</span>
      <span className="block text-[13px] text-white/55">{detail}</span>
    </button>
  )
}
