import { createSimulation } from '../../simulation/engine'
import { boardOf, type Board } from '../system/stations'
import type { Drill } from '../../drills/types'
import type { HistoryPoint } from '../../types'

export const REPLAY_SECONDS = 60
const SEED = 11

export interface Frame { points: HistoryPoint[]; board: Board }

// Replays a drill exactly as it was set up, one simulated second at a time
export function replay(drill: Drill): (second: number) => Frame {
  let calls = new Map<string, number>()
  const { nodes, edges } = drill.graph
  const sim = createSimulation({
    nodes, edges, disturbances: drill.disturbances, seed: SEED,
    onHop: hop => { calls.set(hop.edgeId, (calls.get(hop.edgeId) ?? 0) + 1) },
  })
  return second => {
    calls = new Map()
    sim.advanceTo(second * 1000)
    return { points: sim.history(), board: boardOf(nodes, edges, sim.metrics(), calls) }
  }
}
