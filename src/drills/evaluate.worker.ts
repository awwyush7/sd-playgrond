import { findDrill } from '.'
import { evaluate } from './evaluate'
import type { KnobValues } from './types'

export interface EvaluateRequest { drillId: string; values: KnobValues }

self.onmessage = (event: MessageEvent<EvaluateRequest>) => {
  const drill = findDrill(event.data.drillId)
  if (drill) self.postMessage(evaluate(drill, event.data.values))
}
