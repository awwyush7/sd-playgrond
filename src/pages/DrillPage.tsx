import { useEffect } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { Canvas } from '../components/canvas/Canvas'
import { DrillBoard } from '../components/drill/DrillBoard'
import { DrillPanel } from '../components/drill/DrillPanel'
import { SiteHeader } from '../components/layout/SiteHeader'
import type { Drill } from '../drills/types'
import { useDrillStore } from '../stores/drillStore'
import { useMediaQuery } from '../utils/useMediaQuery'

export default function DrillPage({ drill }: { drill: Drill }) {
  const active = useDrillStore(s => s.drill)
  const roomForCanvas = useMediaQuery('(min-width: 78rem)')  // below this its numbers are too small to read

  useEffect(() => {
    useDrillStore.getState().open(drill)
    return () => useDrillStore.getState().close()
  }, [drill])

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-panel">
      <SiteHeader wide className="max-md:hidden" />
      <main className="flex flex-1 min-h-0 flex-col md:flex-row max-md:landscape:flex-row">
        <div className="relative flex-shrink-0 overflow-y-auto md:flex-1 md:min-w-0 max-md:landscape:w-1/2">
          {active !== drill ? null : roomForCanvas
            ? <ReactFlowProvider key={drill.id}><Canvas locked /></ReactFlowProvider>
            : <DrillBoard key={drill.id} drill={drill} />}
        </div>
        {active === drill && <DrillPanel key={drill.id} drill={drill} />}
      </main>
    </div>
  )
}
