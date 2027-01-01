import { createSimulation } from '../../simulation/engine'
import type { Drill } from '../../drills/types'
import type { HistoryPoint } from '../../types'

export const INCIDENT_SECONDS = 60
const SEED = 11

// Replays a drill exactly as it was set up, one simulated second at a time
export function replayIncident(drill: Drill) {
  const sim = createSimulation({ ...drill.graph, disturbances: drill.disturbances, seed: SEED })
  return (second: number): HistoryPoint[] => {
    sim.advanceTo(second * 1000)
    return sim.history()
  }
}

// The share of requests that succeeded over the last few seconds, or null before there are any
export function recentSuccess(points: HistoryPoint[], seconds = 3): number | null {
  const last = points.slice(-seconds)
  const ok = last.reduce((sum, p) => sum + p.succeeded, 0)
  const all = last.reduce((sum, p) => sum + p.succeeded + p.failed, 0)
  return all > 0 ? (100 * ok) / all : null
}
