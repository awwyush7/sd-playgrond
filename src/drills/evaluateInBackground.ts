import { evaluate } from './evaluate'
import type { EvaluateRequest } from './evaluate.worker'
import type { Drill, KnobValues, Verdict } from './types'

// Three full replays take a noticeable moment on a phone, so they run off the main thread.
// Where workers are not available the page does the work itself.
export function evaluateInBackground(drill: Drill, values: KnobValues): Promise<Verdict> {
  return new Promise(resolve => {
    let worker: Worker
    try {
      worker = new Worker(new URL('./evaluate.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      resolve(evaluate(drill, values))
      return
    }
    worker.onmessage = (event: MessageEvent<Verdict>) => {
      worker.terminate()
      resolve(event.data)
    }
    worker.onerror = () => {
      worker.terminate()
      resolve(evaluate(drill, values))
    }
    worker.postMessage({ drillId: drill.id, values } satisfies EvaluateRequest)
  })
}
