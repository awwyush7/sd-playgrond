import { useEffect } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { Canvas } from '../components/canvas/Canvas'
import { DrillPanel } from '../components/drill/DrillPanel'
import { SiteHeader } from '../components/layout/SiteHeader'
import type { Drill } from '../drills/types'
import { useDrillStore } from '../stores/drillStore'

export default function DrillPage({ drill }: { drill: Drill }) {
  const active = useDrillStore(s => s.drill)

  useEffect(() => {
    useDrillStore.getState().open(drill)
    return () => useDrillStore.getState().close()
  }, [drill])

  return (
    <div className="flex flex-col h-dvh overflow-hidden">
      <SiteHeader className="max-md:hidden" />
      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        <div className="relative h-[34dvh] md:h-auto md:flex-1 overflow-hidden">
          <ReactFlowProvider key={drill.id}>
            <Canvas locked />
          </ReactFlowProvider>
        </div>
        {active === drill && <DrillPanel key={drill.id} drill={drill} />}
      </div>
    </div>
  )
}
