import { useEffect } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { Canvas } from '../components/canvas/Canvas'
import { DrillPanel } from '../components/drill/DrillPanel'
import { PhoneSystem } from '../components/drill/PhoneSystem'
import { SiteHeader } from '../components/layout/SiteHeader'
import type { Drill } from '../drills/types'
import { useDrillStore } from '../stores/drillStore'
import { useMediaQuery } from '../utils/useMediaQuery'

export default function DrillPage({ drill }: { drill: Drill }) {
  const active = useDrillStore(s => s.drill)
  const wide = useMediaQuery('(min-width: 768px)')

  useEffect(() => {
    useDrillStore.getState().open(drill)
    return () => useDrillStore.getState().close()
  }, [drill])

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-panel">
      <SiteHeader wide className="max-md:hidden" />
      <main className="flex flex-1 min-h-0 flex-col md:flex-row">
        <div className="relative md:flex-1 flex-shrink-0 overflow-hidden">
          {active !== drill ? null : wide
            ? <ReactFlowProvider key={drill.id}><Canvas locked /></ReactFlowProvider>
            : <PhoneSystem key={drill.id} />}
        </div>
        {active === drill && <DrillPanel key={drill.id} drill={drill} />}
      </main>
    </div>
  )
}
