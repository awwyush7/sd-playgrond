import { useState } from 'react'
import { formatRoute } from '../../app/route'
import { describeSolve, type DrillProgress } from '../../drills/progress'
import type { Drill } from '../../drills/types'

// Never names the cause, so the person who gets it can still try the drill
function resultText(drill: Drill, progress: DrillProgress): string {
  const how = describeSolve(progress)
  return `I fixed “${drill.title}” on SD Playground${how && ` ${how}`}. ${drill.summary} Can you find out why?\n${window.location.origin}${formatRoute({ page: 'drill', id: drill.id })}`
}

export function ShareResult({ drill, progress }: { drill: Drill; progress: DrillProgress }) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const text = resultText(drill, progress)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this text:', text)
    }
  }

  return (
    <button onClick={share} className="rounded-md border border-white/20 text-white/85 text-[14px] px-3 py-2 hover:border-white/50">
      <span aria-live="polite">{copied ? 'Copied' : 'Copy my result'}</span>
    </button>
  )
}
