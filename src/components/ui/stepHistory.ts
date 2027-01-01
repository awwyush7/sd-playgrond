import { useGraphStore } from '../../stores/graphStore'
import { useSimulationStore } from '../../stores/simulationStore'

// A running simulation follows the change. Inspect shows a path that may no longer exist, so it ends.
export function stepHistory(direction: 'undo' | 'redo') {
  const { status, exitInspect } = useSimulationStore.getState()
  if (status === 'inspecting') exitInspect()
  useGraphStore.getState()[direction]()
}
